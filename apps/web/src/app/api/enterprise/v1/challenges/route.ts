import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withEnterprise<{ verifierId?: string | null; purpose?: 'credential' | 'passport'; ttlSeconds?: number }>(
    request,
    { method: 'POST', auth: 'session-or-key' },
    async ({ requestId, actor, body, service }) => {
      const challenge = await service.createChallenge(actor, body ?? {});
      return enterpriseJson(challenge, { status: 201, requestId });
    },
  );
}

export const GET = methodNotAllowedFor('POST');
export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
