import {
  clientMeta,
  enterpriseJson,
  methodNotAllowedFor,
  sessionCookies,
  withEnterprise,
} from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withEnterprise<Record<string, unknown>>(request, { method: 'POST', auth: 'public', requireBody: true }, async ({ requestId, body, service }) => {
    const result = await service.signup(body, clientMeta(request));
    return enterpriseJson(
      {
        user: result.user,
        organization: result.organization,
        csrfToken: result.csrfToken,
        expiresInHours: service.sessionTtlHours,
      },
      { status: 201, requestId, cookies: sessionCookies(request, result, service.sessionTtlHours) },
    );
  });
}

export const GET = methodNotAllowedFor('POST');
export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
