export type Role = 'owner' | 'admin' | 'security_admin' | 'issuer_admin' | 'verifier_admin' | 'developer' | 'auditor';

export interface EnterpriseUser {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'invited' | 'disabled';
  createdAt: string;
  lastLoginAt: string | null;
}

export interface EnterpriseOrg {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'disabled';
  plan: 'pilot' | 'team' | 'enterprise';
  createdAt: string;
}

export interface SessionInfo {
  user: EnterpriseUser;
  organization: EnterpriseOrg;
  permissions: string[];
  version: string;
}

export interface IssuerKey {
  id: string;
  issuerId: string;
  kid: string;
  publicKey: string;
  algorithm: string;
  status: 'active' | 'retired' | 'disabled';
  createdAt: string;
  retiredAt: string | null;
  managed: boolean;
}

export interface StatusListInfo {
  id: string;
  issuerId: string;
  purpose: string;
  bits: number;
  version: number;
  size: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Issuer {
  id: string;
  projectId: string | null;
  name: string;
  did: string;
  status: 'active' | 'disabled';
  kmsProvider: string;
  createdAt: string;
  disabledAt: string | null;
  keys: IssuerKey[];
  statusList: StatusListInfo | null;
}

export interface TrustPolicyRules {
  allowedIssuerIds?: string[];
  allowedSchemas?: string[];
  requiredAttributes?: string[];
  requireStatusList?: boolean;
  maxCredentialAgeDays?: number;
  allowDemoIssuers?: boolean;
}

export interface TrustPolicy {
  id: string;
  name: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  rules: TrustPolicyRules;
  createdBy: string;
  createdAt: string;
  publishedAt: string | null;
}

export interface Verifier {
  id: string;
  projectId: string | null;
  name: string;
  did: string;
  policyId: string | null;
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface CredentialRecord {
  id: string;
  projectId: string | null;
  issuerId: string;
  issuerKeyId: string;
  schema: string;
  holderDid: string;
  holderPublicKey: string;
  status: 'active' | 'revoked' | 'expired';
  issuedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  statusListId: string;
  statusIndex: number;
}

export interface CredentialVaultEntry {
  name: string;
  value: string | number | boolean;
  [key: string]: unknown;
}

export interface IssuedCredential {
  credential: { id: string; [key: string]: unknown };
  vault: CredentialVaultEntry[];
  record: CredentialRecord;
  warning: string;
}

export interface AuditEvent {
  id: string;
  projectId: string | null;
  actorType: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'denied' | 'failure';
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  projectId: string | null;
  name: string;
  prefix: string;
  role: Role;
  scopes: string[];
  status: 'active' | 'revoked';
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

export interface UsageItem {
  metric: string;
  count: number;
  limit: number | null;
}

export interface UsageSummary {
  windowStart: string;
  items: UsageItem[];
  breakdown: Array<{ metric: string; projectId: string; count: number }>;
}

export interface OverviewData {
  organization: EnterpriseOrg;
  projects: Array<{ id: string; name: string; slug: string; environment: string }>;
  counts: {
    members: number;
    issuers: number;
    activeKeys: number;
    verifiers: number;
    policies: number;
    credentials: number;
    challenges: number;
  };
  usage: UsageItem[];
  recentAudit: AuditEvent[];
  setup: Array<{ id: string; label: string; done: boolean; href: string }>;
}

export interface ChallengeResult {
  challengeId: string;
  nonce: string;
  expiresAt: string;
  purpose: string;
  policyId: string | null;
}

export interface VerifyResult {
  valid: boolean;
  reason?: string;
  requestId: string;
  disclosed: string[];
  issuerId?: string;
  policyId?: string;
  durationMs: number;
}

export interface VerificationDraft {
  credential: unknown;
  vault: CredentialVaultEntry[];
  holderPrivateKey?: string;
  holderPublicKey?: string;
  label?: string;
}

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  security_admin: 'Security admin',
  issuer_admin: 'Issuer admin',
  verifier_admin: 'Verifier admin',
  developer: 'Developer',
  auditor: 'Auditor',
};

export const ASSIGNABLE_ROLES: Role[] = ['admin', 'security_admin', 'issuer_admin', 'verifier_admin', 'developer', 'auditor'];

export const ALL_PERMISSIONS: string[] = [
  'org.read',
  'org.manage',
  'member.read',
  'member.manage',
  'project.read',
  'project.manage',
  'issuer.read',
  'issuer.manage',
  'issuer.key.rotate',
  'issuer.disable',
  'verifier.read',
  'verifier.manage',
  'policy.read',
  'policy.manage',
  'credential.read',
  'credential.issue',
  'credential.revoke',
  'verification.create',
  'verification.read',
  'audit.read',
  'apikey.read',
  'apikey.manage',
  'usage.read',
  'security.manage',
];
