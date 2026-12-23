import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withEnterprise<{ metric: 'verification' | 'issuance' | 'challenge'; dailyLimit: number }>(
    request,
    { method: 'POST', requireBody: true },
    async ({ requestId, actor, body, service }) => {
      await service.setQuota(actor, body.metric, body.dailyLimit);
      return enterpriseJson(await service.usage(actor), { requestId });
    },
  );
}

export const GET = methodNotAllowedFor('POST');
export const PUT = methodNotAllowedFor('POST');
export const PATCH = methodNotAllowedFor('POST');
export const DELETE = methodNotAllowedFor('POST');
