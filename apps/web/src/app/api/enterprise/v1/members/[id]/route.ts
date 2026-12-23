import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';
import type { Role } from '@rivicq/enterprise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<{ role?: Role; status?: 'active' | 'disabled' }>(
    request,
    { method: 'PATCH', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      if (body?.role) {
        const member = await service.updateMemberRole(actor, id, body.role);
        return enterpriseJson({ member }, { requestId });
      }
      if (body?.status === 'active' || body?.status === 'disabled') {
        const member = await service.setMemberStatus(actor, id, body.status);
        return enterpriseJson({ member }, { requestId });
      }
      return enterpriseJson({ error: { code: 'VALIDATION_ERROR', message: 'Provide a role or a status.' } }, { status: 422, requestId });
    },
  );
}

export const GET = methodNotAllowedFor('PATCH');
export const POST = methodNotAllowedFor('PATCH');
export const PUT = methodNotAllowedFor('PATCH');
export const DELETE = methodNotAllowedFor('PATCH');
