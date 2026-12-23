import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<undefined>(request, { method: 'DELETE' }, async ({ requestId, actor, service }) => {
    const record = await service.revokeCredential(actor, id);
    return enterpriseJson({ credential: record }, { requestId });
  });
}

export const GET = methodNotAllowedFor('DELETE');
export const POST = methodNotAllowedFor('DELETE');
export const PUT = methodNotAllowedFor('DELETE');
export const PATCH = methodNotAllowedFor('DELETE');
