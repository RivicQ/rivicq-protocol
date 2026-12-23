import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withEnterprise<Record<string, unknown>>(
    request,
    { method: 'POST', auth: 'session-or-key', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const result = await service.verifyPresentation(actor, body as never);
      return enterpriseJson(result, { requestId });
    },
  );
}

export const GET = methodNotAllowedFor('POST');
export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
