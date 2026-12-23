import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<{ policyId?: string | null; status?: 'active' | 'disabled' }>(
    request,
    { method: 'PATCH', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      const verifier = await service.updateVerifier(actor, id, body ?? {});
      return enterpriseJson({ verifier }, { requestId });
    },
  );
}

export const GET = methodNotAllowedFor('PATCH');
export const POST = methodNotAllowedFor('PATCH');
export const PUT = methodNotAllowedFor('PATCH');
export const DELETE = methodNotAllowedFor('PATCH');
