import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson(await service.usage(actor), { requestId });
  });
}

export const POST = methodNotAllowedFor('GET');
export const PUT = methodNotAllowedFor('GET');
export const PATCH = methodNotAllowedFor('GET');
export const DELETE = methodNotAllowedFor('GET');
