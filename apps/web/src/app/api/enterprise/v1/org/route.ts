import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson(await service.overview(actor), { requestId });
  });
}

export async function PATCH(request: Request) {
  return withEnterprise<{ name?: string }>(request, { method: 'PATCH' }, async ({ requestId, actor, body, service }) => {
    const organization = await service.updateOrganization(actor, body ?? {});
    return enterpriseJson({ organization }, { requestId });
  });
}

export const POST = methodNotAllowedFor('PATCH');
export const PUT = methodNotAllowedFor('PATCH');
export const DELETE = methodNotAllowedFor('PATCH');
