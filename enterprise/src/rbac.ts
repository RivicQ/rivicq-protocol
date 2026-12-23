import type { Actor, Permission, Role } from './types';

const READ_ONLY: Permission[] = [
  'org.read',
  'member.read',
  'project.read',
  'issuer.read',
  'verifier.read',
  'policy.read',
  'credential.read',
  'verification.read',
  'audit.read',
  'apikey.read',
  'usage.read',
];

export const ALL_PERMISSIONS: Permission[] = [
  ...READ_ONLY,
  'org.manage',
  'member.manage',
  'project.manage',
  'issuer.manage',
  'issuer.key.rotate',
  'issuer.disable',
  'verifier.manage',
  'policy.manage',
  'credential.issue',
  'credential.revoke',
  'verification.create',
  'apikey.manage',
  'security.manage',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  security_admin: [
    ...READ_ONLY,
    'security.manage',
    'apikey.manage',
    'member.manage',
  ],
  issuer_admin: [
    'org.read',
    'project.read',
    'issuer.read',
    'issuer.manage',
    'issuer.key.rotate',
    'issuer.disable',
    'policy.read',
    'credential.read',
    'credential.issue',
    'credential.revoke',
    'usage.read',
  ],
  verifier_admin: [
    'org.read',
    'project.read',
    'issuer.read',
    'verifier.read',
    'verifier.manage',
    'policy.read',
    'policy.manage',
    'credential.read',
    'verification.create',
    'verification.read',
    'usage.read',
  ],
  developer: [
    'org.read',
    'project.read',
    'issuer.read',
    'verifier.read',
    'policy.read',
    'verification.create',
    'verification.read',
    'usage.read',
    'apikey.read',
  ],
  auditor: READ_ONLY,
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Organisation Owner',
  admin: 'Organisation Administrator',
  security_admin: 'Security Administrator',
  issuer_admin: 'Issuer Administrator',
  verifier_admin: 'Verifier Administrator',
  developer: 'Developer',
  auditor: 'Auditor / Read-only Reviewer',
};

export const ROLES = Object.keys(ROLE_PERMISSIONS) as Role[];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as string[]).includes(value);
}

/**
 * Effective permissions are the role grant, narrowed by API-key scopes when
 * present. Scopes can never widen a role.
 */
export function effectivePermissions(actor: Pick<Actor, 'role' | 'scopes'>): Set<Permission> {
  const granted = new Set(ROLE_PERMISSIONS[actor.role] ?? []);
  if (actor.scopes && actor.scopes.length > 0) {
    const narrowed = new Set<Permission>();
    for (const scope of actor.scopes) {
      if (granted.has(scope)) narrowed.add(scope);
    }
    return narrowed;
  }
  return granted;
}

export function can(actor: Pick<Actor, 'role' | 'scopes'>, permission: Permission): boolean {
  return effectivePermissions(actor).has(permission);
}

export function assertCan(actor: Pick<Actor, 'role' | 'scopes'>, permission: Permission): void {
  if (!can(actor, permission)) {
    const error = new Error(`The ${actor.role} role is not permitted to perform ${permission}.`);
    error.name = 'AuthorizationError';
    throw error;
  }
}

export function permissionsForRole(role: Role): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}
