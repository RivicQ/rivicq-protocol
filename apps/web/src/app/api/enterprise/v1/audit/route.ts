import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, request: req, actor, service }) => {
    const params = new URL(req.url).searchParams;
    const rawLimit = Number(params.get('limit') ?? '100');
    const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, Math.floor(rawLimit))) : 100;
    const before = params.get('before') ?? undefined;
    const events = await service.listAudit(actor, limit, before);
    return enterpriseJson({ events, nextBefore: events.length === limit ? events[events.length - 1]?.createdAt ?? null : null }, { requestId });
  });
}

export const POST = methodNotAllowedFor('GET');
export const PUT = methodNotAllowedFor('GET');
export const PATCH = methodNotAllowedFor('GET');
export const DELETE = methodNotAllowedFor('GET');
