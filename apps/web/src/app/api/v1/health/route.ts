import { jsonResponse, withApi, PLATFORM_VERSION, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApi(request, { method: 'GET' }, async ({ requestId }) =>
    jsonResponse(
      {
        status: 'ok',
        platform: 'rivicq-protocol',
        version: PLATFORM_VERSION,
        time: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        environment: process.env.NODE_ENV ?? 'development',
        checks: {
          api: 'ok',
          engine: 'ok',
        },
      },
      { requestId },
    ),
  );
}

export const POST = methodNotAllowedFor('GET');

export const PUT = methodNotAllowedFor('GET');

export const PATCH = methodNotAllowedFor('GET');

export const DELETE = methodNotAllowedFor('GET');
