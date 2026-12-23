import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET' }, async ({ requestId, request: req, actor, service }) => {
    const params = new URL(req.url).searchParams;
    const frameworks = params
      .getAll('framework')
      .flatMap((value) => value.split(','))
      .map((value) => value.trim())
      .filter(Boolean);
    const report = await service.complianceReport(actor, frameworks.length > 0 ? { frameworks } : {});
    return enterpriseJson(report, { requestId });
  });
}

export const POST = methodNotAllowedFor('GET');
export const PUT = methodNotAllowedFor('GET');
export const PATCH = methodNotAllowedFor('GET');
export const DELETE = methodNotAllowedFor('GET');
