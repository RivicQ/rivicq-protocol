import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { sha256Hex } from '@rivicq/protocol-core';
import {
  EnterpriseError,
  constantTimeEqualHex,
  type Actor,
  type EnterpriseService,
  type Organization,
  type SessionResult,
  type User,
} from '@rivicq/enterprise';
import { logger } from './logger';
import { takeToken } from './rate-limit';
import { EnterpriseUnavailableError, getEnterprise, type EnterpriseBundle } from './enterprise';

export const SESSION_COOKIE = 'rq_ent_session';
export const CSRF_COOKIE = 'rq_ent_csrf';
export const CSRF_HEADER = 'x-rivicq-csrf';
export const MAX_ENTERPRISE_BODY_BYTES = 96 * 1024;

export interface EnterpriseSession {
  sessionId: string;
  user: User;
  organization: Organization;
}

export interface EnterpriseHandlerContext<T> {
  requestId: string;
  request: Request;
  body: T;
  service: EnterpriseService;
  bundle: EnterpriseBundle;
  actor: Actor;
  session?: EnterpriseSession;
}

interface EnterpriseOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  auth?: 'session' | 'session-or-key' | 'public';
  requireBody?: boolean;
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=') || undefined;
  }
  return undefined;
}

function isSecureRequest(request: Request): boolean {
  return new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
}

function serializeCookie(request: Request, name: string, value: string, options: { httpOnly: boolean; maxAge: number }): string {
  const parts = [`${name}=${value}`, 'Path=/', `Max-Age=${options.maxAge}`, 'SameSite=Lax'];
  if (options.httpOnly) parts.push('HttpOnly');
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
}

export function sessionCookies(request: Request, result: SessionResult, ttlHours = 12): string[] {
  const maxAge = ttlHours * 3600;
  return [
    serializeCookie(request, SESSION_COOKIE, result.token, { httpOnly: true, maxAge }),
    serializeCookie(request, CSRF_COOKIE, result.csrfToken, { httpOnly: false, maxAge }),
  ];
}

export function clearSessionCookies(request: Request): string[] {
  return [
    serializeCookie(request, SESSION_COOKIE, '', { httpOnly: true, maxAge: 0 }),
    serializeCookie(request, CSRF_COOKIE, '', { httpOnly: false, maxAge: 0 }),
  ];
}

export function withCookies(response: NextResponse, cookies: string[]): NextResponse {
  for (const cookie of cookies) response.headers.append('set-cookie', cookie);
  return response;
}

export function enterpriseJson(
  body: unknown,
  init: { status?: number; requestId: string; cookies?: string[]; headers?: Record<string, string> },
): NextResponse {
  const response = NextResponse.json(body, { status: init.status ?? 200 });
  response.headers.set('x-request-id', init.requestId);
  response.headers.set('cache-control', 'no-store');
  response.headers.set('x-robots-tag', 'noindex');
  if (init.cookies) for (const cookie of init.cookies) response.headers.append('set-cookie', cookie);
  if (init.headers) for (const [key, value] of Object.entries(init.headers)) response.headers.set(key, value);
  return response;
}

export function enterpriseError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: unknown,
): NextResponse {
  return enterpriseJson(
    { error: { code, message, requestId, ...(details ? { details } : {}) } },
    { status, requestId },
  );
}

export function methodNotAllowedFor(method: 'GET' | 'POST' | 'PATCH' | 'DELETE') {
  return async (request: Request): Promise<NextResponse> => {
    const requestId = crypto.randomUUID();
    const response = enterpriseError(405, 'METHOD_NOT_ALLOWED', `Use ${method} for this endpoint.`, requestId);
    response.headers.set('allow', method);
    return response;
  };
}

export function clientMeta(request: Request): { ipHash: string | null; userAgentHash: string | null } {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || request.headers.get('cf-connecting-ip') || null;
  const userAgent = request.headers.get('user-agent') ?? null;
  return {
    ipHash: ip ? sha256Hex(`rivicq-enterprise-ip:${ip}`) : null,
    userAgentHash: userAgent ? sha256Hex(`rivicq-enterprise-ua:${userAgent}`) : null,
  };
}

export function withEnterprise<T>(
  request: Request,
  options: EnterpriseOptions,
  handler: (context: EnterpriseHandlerContext<T>) => Promise<NextResponse>,
): Promise<NextResponse> {
  return runEnterprise(request, options, handler);
}

async function runEnterprise<T>(
  request: Request,
  options: EnterpriseOptions,
  handler: (context: EnterpriseHandlerContext<T>) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = crypto.randomUUID();
  const started = performance.now();
  const path = new URL(request.url).pathname;
  let status = 500;
  let actorRole: string | null = null;
  let authType: 'session' | 'api-key' | 'none' = 'none';

  const finish = (response: NextResponse): NextResponse => {
    status = response.status;
    return response;
  };

  try {
    if (request.method !== options.method) {
      const response = enterpriseError(405, 'METHOD_NOT_ALLOWED', `Use ${options.method} for this endpoint.`, requestId);
      response.headers.set('allow', options.method);
      return finish(response);
    }

    const limit = await takeToken(request);
    if (!limit.allowed) {
      const response = enterpriseError(429, 'RATE_LIMITED', 'Too many requests. Please retry later.', requestId);
      response.headers.set('retry-after', String(limit.retryAfterSeconds));
      return finish(response);
    }

    const bundle = await getEnterprise();
    const auth = options.auth ?? 'session-or-key';
    let actor: Actor | undefined;
    let session: EnterpriseSession | undefined;

    if (auth !== 'public') {
      const headerKey = request.headers.get('x-api-key')?.trim();
      if (auth === 'session-or-key' && headerKey) {
        const keyActor = await bundle.service.authenticateApiKey(headerKey);
        if (!keyActor) return finish(enterpriseError(401, 'INVALID_API_KEY', 'The API key is not valid, revoked or expired.', requestId));
        actor = keyActor;
        authType = 'api-key';
      } else {
        const token = readCookie(request, SESSION_COOKIE);
        const context = await bundle.service.session(token);
        if (!context) {
          return finish(enterpriseError(401, 'AUTH_REQUIRED', 'Sign in to the enterprise console to continue.', requestId));
        }
        if (request.method !== 'GET') {
          const csrfCookie = readCookie(request, CSRF_COOKIE);
          const csrfHeader = request.headers.get(CSRF_HEADER);
          if (!csrfCookie || !csrfHeader || !constantTimeEqualHex(csrfCookie, csrfHeader)) {
            return finish(enterpriseError(403, 'CSRF_FAILED', 'The request is missing a valid CSRF token.', requestId));
          }
        }
        session = context;
        actor = bundle.service.actorFromSession(context);
        authType = 'session';
      }
      actorRole = actor.role;
    }

    let body = undefined as T;
    if (options.requireBody || request.method !== 'GET') {
      const contentLength = Number(request.headers.get('content-length') ?? '0');
      if (Number.isFinite(contentLength) && contentLength > MAX_ENTERPRISE_BODY_BYTES) {
        return finish(enterpriseError(413, 'BODY_TOO_LARGE', 'Request body exceeds the 96 KiB limit.', requestId));
      }
      const text = await request.text();
      if (text.length > MAX_ENTERPRISE_BODY_BYTES) {
        return finish(enterpriseError(413, 'BODY_TOO_LARGE', 'Request body exceeds the 96 KiB limit.', requestId));
      }
      if (text) {
        try {
          body = JSON.parse(text) as T;
        } catch {
          return finish(enterpriseError(400, 'INVALID_JSON', 'Request body is not valid JSON.', requestId));
        }
      } else if (options.requireBody) {
        return finish(enterpriseError(400, 'INVALID_JSON', 'A JSON body is required.', requestId));
      }
    }

    const response = await handler({
      requestId,
      request,
      body,
      service: bundle.service,
      bundle,
      actor: actor as Actor,
      ...(session ? { session } : {}),
    });
    return finish(response);
  } catch (error) {
    if (error instanceof EnterpriseError) {
      return finish(enterpriseError(error.status, error.code, error.message, requestId, error.details));
    }
    if (error instanceof EnterpriseUnavailableError) {
      return finish(enterpriseError(503, error.code, error.message, requestId));
    }
    if (error instanceof ZodError) {
      return finish(
        enterpriseError(
          422,
          'VALIDATION_ERROR',
          'Request failed schema validation.',
          requestId,
          error.issues.slice(0, 8).map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
        ),
      );
    }
    logger.error({
      event: 'enterprise_api_unhandled_error',
      requestId,
      path,
      message: error instanceof Error ? error.name : 'UnknownError',
    });
    return finish(enterpriseError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.', requestId));
  } finally {
    logger.info({
      event: 'enterprise_api_request',
      requestId,
      method: request.method,
      path,
      status,
      durationMs: Math.round(performance.now() - started),
      authType,
      ...(actorRole ? { actorRole } : {}),
    });
  }
}
