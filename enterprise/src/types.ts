export const ENTERPRISE_VERSION = '0.2.0-pilot.1';
export const ENTERPRISE_API_VERSION = 'v1';
export const ENTERPRISE_WARNING =
  'Enterprise pilot: software-managed issuer keys, no external KMS/HSM, no independent audit. Not for production identity assurance.';

export type Role =
  | 'owner'
  | 'admin'
  | 'security_admin'
  | 'issuer_admin'
  | 'verifier_admin'
  | 'developer'
  | 'auditor';

export type Permission =
  | 'org.read'
  | 'org.manage'
  | 'member.read'
  | 'member.manage'
  | 'project.read'
  | 'project.manage'
  | 'issuer.read'
  | 'issuer.manage'
  | 'issuer.key.rotate'
  | 'issuer.disable'
  | 'verifier.read'
  | 'verifier.manage'
  | 'policy.read'
  | 'policy.manage'
  | 'credential.read'
  | 'credential.issue'
  | 'credential.revoke'
  | 'verification.create'
  | 'verification.read'
  | 'audit.read'
  | 'apikey.read'
  | 'apikey.manage'
  | 'usage.read'
  | 'security.manage';

export interface Actor {
  orgId: string;
  role: Role;
  userId?: string;
  sessionId?: string;
  apiKeyId?: string;
  projectId?: string | null;
  scopes?: Permission[];
  label: string;
}

export type Environment = 'sandbox' | 'production';
export type EntityStatus = 'active' | 'disabled' | 'pending' | 'revoked';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: EntityStatus;
  plan: 'pilot' | 'team' | 'enterprise';
  createdAt: string;
}

export interface User {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'invited' | 'disabled';
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Project {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  environment: Environment;
  status: EntityStatus;
  createdAt: string;
}

export type KmsProvider = 'software' | 'external-kms' | 'external-hsm';

export interface Issuer {
  id: string;
  orgId: string;
  projectId: string | null;
  name: string;
  did: string;
  status: EntityStatus;
  kmsProvider: KmsProvider;
  createdAt: string;
  disabledAt: string | null;
}

export interface IssuerKey {
  id: string;
  issuerId: string;
  orgId: string;
  kid: string;
  publicKey: string;
  algorithm: string;
  status: 'active' | 'retired' | 'disabled';
  createdAt: string;
  retiredAt: string | null;
  managed: boolean;
}

export interface Verifier {
  id: string;
  orgId: string;
  projectId: string | null;
  name: string;
  did: string;
  policyId: string | null;
  status: EntityStatus;
  createdAt: string;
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
  orgId: string;
  name: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  rules: TrustPolicyRules;
  createdBy: string;
  createdAt: string;
  publishedAt: string | null;
}

export interface CredentialRecord {
  id: string;
  orgId: string;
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

export interface StatusList {
  id: string;
  orgId: string;
  issuerId: string;
  purpose: string;
  sizeBits: number;
  version: number;
  updatedAt: string;
}

export interface ApiKeyRecord {
  id: string;
  orgId: string;
  projectId: string | null;
  name: string;
  prefix: string;
  role: Role;
  scopes: Permission[];
  status: 'active' | 'revoked';
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

export interface ChallengeRecord {
  id: string;
  orgId: string;
  projectId: string | null;
  verifierId: string | null;
  policyId: string | null;
  purpose: 'credential' | 'passport';
  nonceHash: string;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  orgId: string;
  projectId: string | null;
  actorType: 'user' | 'api-key' | 'system';
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'denied' | 'failure';
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface UsageSummary {
  metric: string;
  windowStart: string;
  count: number;
  limit: number | null;
}

export interface SessionContext {
  sessionId: string;
  user: User;
  organization: Organization;
  csrfToken: string;
}
