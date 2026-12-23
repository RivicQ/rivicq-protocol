import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';
import type { TrustPolicyRules } from '@rivicq/enterprise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    return enterpriseJson({ policies: await service.listPolicies(actor) }, { requestId });
  });
}

export async function POST(request: Request) {
  return withEnterprise<{ name: string; rules: TrustPolicyRules }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const policy = await service.createPolicy(actor, body);
      return enterpriseJson({ policy }, { status: 201, requestId });
    },
  );
}

export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
