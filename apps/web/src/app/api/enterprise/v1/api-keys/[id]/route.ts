import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<undefined>(request, { method: 'DELETE' }, async ({ requestId, actor, service }) => {
    await service.revokeApiKey(actor, id);
    return enterpriseJson({ keyId: id, revoked: true }, { requestId });
  });
}

export const GET = methodNotAllowedFor('DELETE');
export const POST = methodNotAllowedFor('DELETE');
export const PUT = methodNotAllowedFor('DELETE');
export const PATCH = methodNotAllowedFor('DELETE');
