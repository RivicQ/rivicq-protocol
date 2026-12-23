import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, actor, service }) => {
    const result = await service.statusListToken(actor, id);
    return enterpriseJson(
      {
        issuerId: id,
        kid: result.kid,
        publicKey: result.publicKey,
        token: result.token,
        list: result.list,
        format: 'rivicq-status-list+jwt',
        warning: 'Status list publishes a bitstring for this issuer. Bit index is randomised per credential but is not a full unlinkability mechanism.',
      },
      { requestId },
    );
  });
}

export const POST = methodNotAllowedFor('GET');
export const PUT = methodNotAllowedFor('GET');
export const PATCH = methodNotAllowedFor('GET');
export const DELETE = methodNotAllowedFor('GET');
