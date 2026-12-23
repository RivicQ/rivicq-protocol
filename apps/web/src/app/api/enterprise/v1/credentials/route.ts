import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ credentials: await service.listCredentials(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<Record<string, unknown>>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const result = await service.issueCredential(actor, body as never);
      return enterpriseJson(result, {
        status: 201,
        requestId,
        headers: { 'cache-control': 'no-store', 'x-rivicq-sensitive': 'attribute-vault-once' },
      });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
