import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { ProtocolError } from '@rivicq/protocol-core';
import { logger } from './logger';
import { takeToken } from './rate-limit';
import { authorizeExternal } from './auth';

export const API_VERSION = 'v1';
export const PLATFORM_VERSION = '0.1.0';
export const MAX_BODY_BYTES = 96 * 1024;

export interface ApiContext<T> {
  requestId: string;
  body: T;
  request: Request;
}

interface ApiOptions {
  method: 'GET' | 'POST';
  requireBody?: boolean;
  demo?: boolean;
  auth?: 'external';
}

export function jsonResponse(
  body: unknown,
  init: { status?: number; requestId: string; headers?: Record<string, string> },
): NextResponse {
  const response = NextResponse.json(body, { status: init.status ?? 200 });
  response.headers.set('x-request-id', init.requestId);
  response.headers.set('cache-control', 'no-store');
  if (init.headers) {
    for (const [key, value] of Object.entries(init.headers)) response.headers.set(key, value);
  }
  return response;
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: Array<{ path: string; message: string }>,
): NextResponse {
  return jsonResponse({ error: { code, message, requestId, ...(details ? { details } : {}) } }, { status, requestId });
}

export function withApi<T>(
  request: Request,
  options: ApiOptions,
  handler: (context: ApiContext<T>) => Promise<NextResponse>,
): Promise<NextResponse> {
  return run(request, options, handler);
}

/**
 * Explicit handler for methods a route does not support. Next.js answers
 * unsupported methods with its own 405 before the route handler runs, which
 * drops the `allow` header; exporting this for the other verbs keeps the
 * standardized 405 response.
 */
export function methodNotAllowedFor(method: 'GET' | 'POST') {
  return (request: Request): Promise<NextResponse> =>
    run(request, { method }, async () => {
      throw new Error('Unreachable: method mismatch is rejected before the handler runs.');
    });
}

async function run<T>(
  request: Request,
  options: ApiOptions,
  handler: (context: ApiContext<T>) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = crypto.randomUUID();
  const started = performance.now();
  const url = new URL(request.url);
  const path = url.pathname;
  let status = 500;
  let authMethod: 'anonymous' | 'api-key' | 'oidc' = 'anonymous';

  const finish = (response: NextResponse): NextResponse => {
    status = response.status;
    return response;
  };

  try {
    if (request.method !== options.method) {
      const response = errorResponse(405, 'METHOD_NOT_ALLOWED', `Use ${options.method} for this endpoint.`, requestId);
      response.headers.set('allow', options.method);
      return finish(response);
    }

    const limit = await takeToken(request);
    if (!limit.allowed) {
      const response = errorResponse(429, 'RATE_LIMITED', 'Too many requests. Please retry later.', requestId);
      response.headers.set('retry-after', String(limit.retryAfterSeconds));
      return finish(response);
    }

    if (options.auth === 'external') {
      const decision = await authorizeExternal(request);
      if (!decision.ok) {
        const response = errorResponse(decision.status, decision.code, decision.message, requestId);
        if (decision.status === 401) response.headers.set('www-authenticate', 'Bearer realm="rivicq"');
        return finish(response);
      }
      authMethod = decision.method;
    }

    let body = undefined as T;
    if (options.requireBody) {
      const contentLength = Number(request.headers.get('content-length') ?? '0');
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return finish(errorResponse(413, 'BODY_TOO_LARGE', 'Request body exceeds the 96 KiB limit.', requestId));
      }
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) {
        return finish(errorResponse(413, 'BODY_TOO_LARGE', 'Request body exceeds the 96 KiB limit.', requestId));
      }
      if (!text) {
        return finish(errorResponse(400, 'INVALID_JSON', 'A JSON body is required.', requestId));
      }
      try {
        body = JSON.parse(text) as T;
      } catch {
        return finish(errorResponse(400, 'INVALID_JSON', 'Request body is not valid JSON.', requestId));
      }
    }

    const response = await handler({ requestId, body, request });
    return finish(response);
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return finish(errorResponse(422, 'VALIDATION_ERROR', 'Request failed schema validation.', requestId, details));
    }
    if (error instanceof ProtocolError) {
      return finish(errorResponse(400, error.code, error.message, requestId));
    }
    logger.error({
      event: 'api_unhandled_error',
      requestId,
      path,
      message: error instanceof Error ? error.name : 'UnknownError',
    });
    return finish(errorResponse(500, 'INTERNAL_ERROR', 'An unexpected error occurred.', requestId));
  } finally {
    logger.info({
      event: 'api_request',
      requestId,
      method: request.method,
      path,
      status,
      durationMs: Math.round(performance.now() - started),
      ...(options.demo ? { demo: true } : {}),
      ...(options.auth === 'external' ? { authMethod } : {}),
    });
  }
}

export function measure(): () => number {
  const started = performance.now();
  return () => Math.round((performance.now() - started) * 100) / 100;
}

export function engineMeta(algorithm: string) {
  return { name: 'rivicq-protocol-core', version: PLATFORM_VERSION, algorithm };
}
