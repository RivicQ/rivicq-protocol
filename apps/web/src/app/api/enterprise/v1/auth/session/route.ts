import { permissionsForRole } from '@rivicq/enterprise';
import { enterpriseJson, methodNotAllowedFor, withEnterprise } from '@/lib/server/enterprise-http';
import { ENTERPRISE_VERSION } from '@rivicq/enterprise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withEnterprise<undefined>(request, { method: 'GET', auth: 'session' }, async ({ requestId, session }) => {
    if (!session) throw new Error('Session context missing.');
    return enterpriseJson(
      {
        authenticated: true,
        user: session.user,
        organization: session.organization,
        permissions: permissionsForRole(session.user.role),
        version: ENTERPRISE_VERSION,
      },
      { requestId },
    );
  });
}

export const POST = methodNotAllowedFor('GET');
export const PUT = methodNotAllowedFor('GET');
export const PATCH = methodNotAllowedFor('GET');
export const DELETE = methodNotAllowedFor('GET');
