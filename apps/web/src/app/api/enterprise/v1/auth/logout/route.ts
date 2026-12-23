import {
  clearSessionCookies,
  enterpriseJson,
  methodNotAllowedFor,
  withCookies,
  withEnterprise,
} from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withEnterprise<Record<string, unknown>>(request, { method: 'POST', auth: 'session' }, async ({ requestId, service, session }) => {
    if (session) await service.logout(session.sessionId);
    return withCookies(enterpriseJson({ ok: true }, { requestId }), clearSessionCookies(request));
  });
}

export const GET = methodNotAllowedFor('POST');
export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
