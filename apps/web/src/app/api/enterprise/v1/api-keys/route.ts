import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ keys: await service.listApiKeys(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<{ name: string; role?: string; scopes?: string[]; projectId?: string | null; expiresInDays?: number }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const result = await service.createApiKey(actor, body as never);
      return enterpriseJson(result, {
        status: 201,
        requestId,
        headers: { 'cache-control': 'no-store', 'x-rivicq-sensitive': 'api-key-once' },
      });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
