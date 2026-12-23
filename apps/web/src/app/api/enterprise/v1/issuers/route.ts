import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ issuers: await service.listIssuers(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<{ name: string; projectId?: string | null }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const result = await service.registerIssuer(actor, body);
      return enterpriseJson(result, { status: 201, requestId });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
