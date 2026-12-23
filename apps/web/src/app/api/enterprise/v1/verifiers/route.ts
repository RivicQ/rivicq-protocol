import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ verifiers: await service.listVerifiers(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<{ name: string; policyId?: string | null; projectId?: string | null }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const verifier = await service.createVerifier(actor, body);
      return enterpriseJson({ verifier }, { status: 201, requestId });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
