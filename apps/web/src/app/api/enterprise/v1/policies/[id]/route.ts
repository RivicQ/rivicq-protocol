import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';
import type { TrustPolicyRules } from '@rivicq/enterprise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<{ action?: 'publish'; rules?: TrustPolicyRules }>(
    request,
    { method: 'PATCH', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      if (body?.action === 'publish') {
        const policy = await service.publishPolicy(actor, id);
        return enterpriseJson({ policy }, { requestId });
      }
      if (body?.rules) {
        const policy = await service.updatePolicy(actor, id, body.rules);
        return enterpriseJson({ policy, note: 'Revised policies return to draft until published.' }, { requestId });
      }
      return enterpriseJson(
        { error: { code: 'VALIDATION_ERROR', message: 'Provide rules to revise or action: publish.' } },
        { status: 422, requestId },
      );
    },
  );
}

export const GET = methodNotAllowedFor('PATCH');
export const POST = methodNotAllowedFor('PATCH');
export const PUT = methodNotAllowedFor('PATCH');
export const DELETE = methodNotAllowedFor('PATCH');
