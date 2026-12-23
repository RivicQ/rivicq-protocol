import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, ROLE_PERMISSIONS, ROLES, can, effectivePermissions, isRole } from './rbac';

describe('RBAC matrix', () => {
  it('grants owners and administrators every permission', () => {
    for (const permission of ALL_PERMISSIONS) {
      expect(can({ role: 'owner' }, permission)).toBe(true);
      expect(can({ role: 'admin' }, permission)).toBe(true);
    }
  });

  it('keeps auditors read-only', () => {
    for (const permission of ALL_PERMISSIONS) {
      const granted = ROLE_PERMISSIONS.auditor.includes(permission);
      if (permission.endsWith('.read')) expect(granted, permission).toBe(true);
      else expect(granted, permission).toBe(false);
    }
  });

  it('prevents developers from issuing or rotating', () => {
    expect(can({ role: 'developer' }, 'credential.issue')).toBe(false);
    expect(can({ role: 'developer' }, 'issuer.key.rotate')).toBe(false);
    expect(can({ role: 'developer' }, 'verification.create')).toBe(true);
  });

  it('separates issuer and verifier administrators', () => {
    expect(can({ role: 'issuer_admin' }, 'issuer.manage')).toBe(true);
    expect(can({ role: 'issuer_admin' }, 'verifier.manage')).toBe(false);
    expect(can({ role: 'issuer_admin' }, 'policy.manage')).toBe(false);
    expect(can({ role: 'verifier_admin' }, 'verifier.manage')).toBe(true);
    expect(can({ role: 'verifier_admin' }, 'policy.manage')).toBe(true);
    expect(can({ role: 'verifier_admin' }, 'issuer.key.rotate')).toBe(false);
  });

  it('gives security administrators security control without issuer control', () => {
    expect(can({ role: 'security_admin' }, 'security.manage')).toBe(true);
    expect(can({ role: 'security_admin' }, 'apikey.manage')).toBe(true);
    expect(can({ role: 'security_admin' }, 'issuer.manage')).toBe(false);
    expect(can({ role: 'security_admin' }, 'credential.issue')).toBe(false);
  });

  it('never lets API-key scopes widen a role', () => {
    const narrowed = effectivePermissions({ role: 'auditor', scopes: ['credential.issue', 'org.read'] });
    expect(narrowed.has('credential.issue')).toBe(false);
    expect(narrowed.has('org.read')).toBe(true);
  });

  it('recognises every role and rejects unknown ones', () => {
    for (const role of ROLES) expect(isRole(role)).toBe(true);
    expect(isRole('superuser')).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});
