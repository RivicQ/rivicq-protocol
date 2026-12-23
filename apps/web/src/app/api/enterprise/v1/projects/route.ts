import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ projects: await service.listProjects(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<{ name: string; environment: 'sandbox' | 'production' }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const project = await service.createProject(actor, body);
      return enterpriseJson({ project }, { status: 201, requestId });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
