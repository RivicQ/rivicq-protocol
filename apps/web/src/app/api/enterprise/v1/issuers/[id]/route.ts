import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<{ action?: 'rotate' | 'disable' | 'enable' }>(
    request,
    { method: 'PATCH', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      if (body?.action === 'rotate') {
        const key = await service.rotateIssuerKey(actor, id);
        return enterpriseJson({ key, note: 'Previous key is retired; credentials issued under it remain verifiable.' }, { requestId });
      }
      if (body?.action === 'disable') {
        await service.disableIssuer(actor, id);
        return enterpriseJson({ issuerId: id, status: 'disabled' }, { requestId });
      }
      if (body?.action === 'enable') {
        await service.enableIssuer(actor, id);
        return enterpriseJson({ issuerId: id, status: 'active' }, { requestId });
      }
      return enterpriseJson(
        { error: { code: 'VALIDATION_ERROR', message: 'Provide action: rotate, disable or enable.' } },
        { status: 422, requestId },
      );
    },
  );
}

export const GET = methodNotAllowedFor('PATCH');
export const POST = methodNotAllowedFor('PATCH');
export const PUT = methodNotAllowedFor('PATCH');
export const DELETE = methodNotAllowedFor('PATCH');
