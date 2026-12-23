import {
  fromBase64Url,
  generateKeyPair,
  issueCredential,
  keyPairToDidKey,
  sha256Hex,
  toBase64Url,
  verifyCredentialPresentation,
  type Credential,
  type CredentialPresentation,
  type AttributeVaultEntry,
} from '@rivicq/protocol-core';
import { z } from 'zod';
import {
  canonicalPayload,
  constantTimeEqualHex,
  createApiKey,
  createSessionToken,
  csrfToken,
  hashPassword,
  hashToken,
  openValue,
  parseApiKey,
  parseSessionToken,
  randomId,
  randomToken,
  sealValue,
  signDetached,
  verifyDetached,
  verifyPassword,
} from './crypto';
import { can } from './rbac';
import {
  ComplianceFrameworkError,
  evaluateCompliance,
  type ComplianceReport,
  type ComplianceSnapshot,
} from './compliance';
import {
  EnterpriseStore,
  dayWindow,
  emptyStatusBits,
  nowIso,
  randomStatusIndex,
  readStatusBit,
  writeStatusBit,
} from './store';
import type {
  Actor,
  ApiKeyRecord,
  AuditEvent,
  CredentialRecord,
  Issuer,
  IssuerKey,
  Organization,
  Permission,
  Project,
  Role,
  StatusList,
  TrustPolicy,
  TrustPolicyRules,
  User,
  Verifier,
} from './types';
import { ENTERPRISE_WARNING, ENTERPRISE_VERSION } from './types';

export class EnterpriseError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'EnterpriseError';
  }
}

export interface EnterpriseConfig {
  sessionSecret: string;
  masterKey: string | null;
  now?: () => number;
  signupEnabled?: boolean;
  statusListBits?: number;
  challengeTtlSeconds?: number;
  credentialTtlDays?: number;
  sessionTtlHours?: number;
  defaultQuotas?: Record<string, number>;
  persistence?: 'sqlite' | 'd1' | 'unknown';
}

const ROLE_RANK: Record<Role, number> = {
  owner: 100,
  admin: 80,
  security_admin: 70,
  issuer_admin: 60,
  verifier_admin: 60,
  developer: 40,
  auditor: 20,
};

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_STATUS_BITS = 16_384;
const MAX_ATTRIBUTES = 16;

const roleSchema = z.enum(['owner', 'admin', 'security_admin', 'issuer_admin', 'verifier_admin', 'developer', 'auditor']);
const permissionSchema = z.enum([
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
]);

const signupSchema = z.object({
  orgName: z.string().trim().min(2).max(80),
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_PATTERN),
  password: z.string().min(12).max(256),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_PATTERN),
  password: z.string().min(1).max(256),
  orgSlug: z.string().trim().max(40).optional(),
});

const acceptInviteSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(12).max(256),
});

const policyRulesSchema = z
  .object({
    allowedIssuerIds: z.array(z.string().uuid()).max(50).optional(),
    allowedSchemas: z.array(z.string().min(1).max(80)).max(20).optional(),
    requiredAttributes: z.array(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/)).max(20).optional(),
    requireStatusList: z.boolean().optional(),
    maxCredentialAgeDays: z.number().int().min(0).max(3650).optional(),
    allowDemoIssuers: z.boolean().optional(),
  })
  .strict();

const attributeSchema = z.object({
  name: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/),
  value: z.union([z.string().max(200), z.number().finite(), z.boolean()]),
});

export interface SessionResult {
  token: string;
  csrfToken: string;
  sessionId: string;
  user: User;
  organization: Organization;
}

export interface Overview {
  organization: Organization;
  projects: Project[];
  counts: {
    members: number;
    issuers: number;
    activeKeys: number;
    verifiers: number;
    policies: number;
    credentials: number;
    challenges: number;
  };
  setup: Array<{ id: string; label: string; done: boolean; href: string }>;
  recentAudit: AuditEvent[];
  usage: Array<{ metric: string; count: number; limit: number | null }>;
  version: string;
  warning: string;
}

function sanitizeAuditReason(reason: string): string {
  return reason.replace(/"[^"]{1,120}"/g, '"…"').slice(0, 120);
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base.length >= 3 ? base : `org-${base || 'team'}`;
}

function assertSlug(value: string): string {
  if (!SLUG_PATTERN.test(value)) throw new EnterpriseError(422, 'INVALID_SLUG', 'Slug must be 3–40 lowercase letters, digits or dashes.');
  return value;
}

function safeMeta(metadata: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_.-]{0,40}$/.test(key)) continue;
    if (/private|secret|password|token|witness|vault|blinding|value|proof|attribute|key_?material/i.test(key)) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 120);
    else if (typeof value === 'number' || typeof value === 'boolean') out[key] = value;
  }
  return out;
}

export class EnterpriseService {
  private readonly now: () => number;

  constructor(
    private readonly store: EnterpriseStore,
    private readonly config: EnterpriseConfig,
  ) {
    if (!config.sessionSecret || config.sessionSecret.length < 24) {
      throw new Error('A session secret of at least 24 characters is required.');
    }
    this.now = config.now ?? (() => Date.now());
  }

  get statusListBits(): number {
    return this.config.statusListBits ?? DEFAULT_STATUS_BITS;
  }

  get sessionTtlHours(): number {
    return this.config.sessionTtlHours ?? 12;
  }

  get challengeTtlSeconds(): number {
    return this.config.challengeTtlSeconds ?? 300;
  }

  get credentialTtlDays(): number {
    return this.config.credentialTtlDays ?? 365;
  }

  // ---------------------------------------------------------------- auth
  async signup(input: unknown, context: { ipHash: string | null; userAgentHash: string | null }): Promise<SessionResult> {
    if (this.config.signupEnabled === false) {
      throw new EnterpriseError(403, 'SIGNUP_DISABLED', 'Self-service organisation creation is disabled.');
    }
    const parsed = signupSchema.safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Signup details are invalid.', parsed.error.issues);
    const at = nowIso(this.now());
    const existing = await this.store.usersByEmail(parsed.data.email);
    if (existing.length > 0) throw new EnterpriseError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    let slug = slugify(parsed.data.orgName);
    if (await this.store.organizationBySlug(slug)) {
      slug = `${slug.slice(0, 30)}-${randomId().replace(/-/g, '').slice(0, 6)}`;
    }
    assertSlug(slug);
    const org: Organization = {
      id: randomId(),
      name: parsed.data.orgName,
      slug,
      status: 'active',
      plan: 'pilot',
      createdAt: at,
    };
    const project: Project = {
      id: randomId(),
      orgId: org.id,
      name: 'Default sandbox',
      slug: 'sandbox',
      environment: 'sandbox',
      status: 'active',
      createdAt: at,
    };
    const password = await hashPassword(parsed.data.password);
    const user: User = {
      id: randomId(),
      orgId: org.id,
      email: parsed.data.email,
      name: parsed.data.name,
      role: 'owner',
      status: 'active',
      createdAt: at,
      lastLoginAt: at,
    };
    await this.store.createOrganization(org);
    await this.store.createProject(project);
    await this.store.createUser({
      ...user,
      passwordHash: password.hash,
      passwordSalt: password.salt,
    });
    for (const [metric, limit] of Object.entries(this.config.defaultQuotas ?? { verification: 1000, issuance: 500, challenge: 5000 })) {
      await this.store.setQuota(org.id, metric, limit);
    }
    await this.audit({
      orgId: org.id,
      projectId: project.id,
      actorType: 'user',
      actorId: user.id,
      action: 'organization.created',
      targetType: 'organization',
      targetId: org.id,
      outcome: 'success',
      metadata: { plan: org.plan, environment: project.environment },
    });
    return this.openSession(user, org, context);
  }

  async login(input: unknown, context: { ipHash: string | null; userAgentHash: string | null }): Promise<SessionResult> {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Login details are invalid.');
    const candidates = await this.store.usersByEmail(parsed.data.email);
    const active = candidates.filter((candidate) => candidate.status === 'active' && candidate.passwordHash && candidate.passwordSalt);
    const matches: Array<User & { passwordHash: string | null; passwordSalt: string | null }> = [];
    for (const candidate of active) {
      if (await verifyPassword(parsed.data.password, candidate.passwordHash ?? '', candidate.passwordSalt ?? '')) {
        matches.push(candidate);
      }
    }
    if (matches.length === 0) {
      await this.audit({
        orgId: candidates[0]?.orgId ?? 'unknown',
        actorType: 'user',
        actorId: 'anonymous',
        action: 'auth.login',
        targetType: 'user',
        targetId: parsed.data.email,
        outcome: 'failure',
        metadata: { reason: 'invalid_credentials' },
      });
      throw new EnterpriseError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    let match = matches[0]!;
    if (matches.length > 1) {
      if (!parsed.data.orgSlug) {
        throw new EnterpriseError(409, 'ORG_REQUIRED', 'This email belongs to more than one organisation. Provide orgSlug.');
      }
      const scoped: Array<User & { passwordHash: string | null; passwordSalt: string | null }> = [];
      for (const candidate of matches) {
        const candidateOrg = await this.store.organization(candidate.orgId);
        if (candidateOrg?.slug === parsed.data.orgSlug) scoped.push(candidate);
      }
      if (scoped.length !== 1) {
        throw new EnterpriseError(409, 'ORG_REQUIRED', 'This email belongs to more than one organisation. Provide orgSlug.');
      }
      match = scoped[0]!;
    }
    const org = await this.store.organization(match.orgId);
    if (!org || org.status !== 'active') throw new EnterpriseError(403, 'ORG_DISABLED', 'This organisation is not active.');
    await this.store.touchLogin(match.id, nowIso(this.now()));
    await this.audit({
      orgId: org.id,
      actorType: 'user',
      actorId: match.id,
      action: 'auth.login',
      targetType: 'session',
      targetId: match.id,
      outcome: 'success',
      metadata: { role: match.role },
    });
    return this.openSession(match, org, context);
  }

  async acceptInvite(input: unknown, context: { ipHash: string | null; userAgentHash: string | null }): Promise<SessionResult> {
    const parsed = acceptInviteSchema.safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Invite details are invalid.');
    const inviteHash = hashToken(parsed.data.token);
    const user = await this.store.userByInviteHash(inviteHash);
    if (!user) throw new EnterpriseError(404, 'INVITE_INVALID', 'This invite is not valid or was already used.');
    if (!user.inviteExpiresAt || Date.parse(user.inviteExpiresAt) <= this.now()) {
      throw new EnterpriseError(410, 'INVITE_EXPIRED', 'This invite has expired.');
    }
    const password = await hashPassword(parsed.data.password);
    await this.store.setUserPassword(user.id, password.hash, password.salt);
    const org = await this.store.organization(user.orgId);
    if (!org) throw new EnterpriseError(404, 'ORG_NOT_FOUND', 'Organisation not found.');
    await this.audit({
      orgId: org.id,
      actorType: 'user',
      actorId: user.id,
      action: 'auth.invite_accepted',
      targetType: 'user',
      targetId: user.id,
      outcome: 'success',
      metadata: { role: user.role },
    });
    return this.openSession({ ...user, status: 'active' }, org, context);
  }

  async session(token: string | undefined): Promise<{ sessionId: string; user: User; organization: Organization } | null> {
    if (!token) return null;
    const sessionId = this.verifySessionToken(token);
    if (!sessionId) return null;
    const record = await this.store.session(sessionId);
    if (!record || record.revokedAt) return null;
    if (Date.parse(record.expiresAt) <= this.now()) return null;
    const user = await this.store.user(record.userId);
    if (!user || user.status !== 'active') return null;
    const organization = await this.store.organization(record.orgId);
    if (!organization || organization.status !== 'active') return null;
    return { sessionId, user, organization };
  }

  async logout(sessionId: string): Promise<void> {
    await this.store.revokeSession(sessionId, nowIso(this.now()));
  }

  actorFromSession(context: { sessionId: string; user: User }): Actor {
    return {
      orgId: context.user.orgId,
      userId: context.user.id,
      sessionId: context.sessionId,
      role: context.user.role,
      projectId: null,
      label: `user:${context.user.email}`,
    };
  }

  async authenticateApiKey(token: string | null): Promise<Actor | null> {
    if (!token) return null;
    const parsed = parseApiKey(token);
    if (!parsed) return null;
    const record = await this.store.apiKeyByPrefix(parsed.prefix);
    if (!record || record.status !== 'active') return null;
    if (record.expiresAt && Date.parse(record.expiresAt) <= this.now()) return null;
    if (!constantTimeEqualHex(hashToken(parsed.secret), record.secretHash)) return null;
    await this.store.touchApiKey(record.id, nowIso(this.now()));
    return {
      orgId: record.orgId,
      apiKeyId: record.id,
      role: record.role,
      projectId: record.projectId,
      scopes: record.scopes,
      label: `api-key:${record.name}`,
    };
  }

  private async openSession(user: User, organization: Organization, context: { ipHash: string | null; userAgentHash: string | null }): Promise<SessionResult> {
    const at = this.now();
    const sessionId = randomId();
    const ttlHours = this.config.sessionTtlHours ?? 12;
    await this.store.createSession({
      id: sessionId,
      userId: user.id,
      orgId: organization.id,
      createdAt: nowIso(at),
      expiresAt: nowIso(at + ttlHours * 3_600_000),
      userAgentHash: context.userAgentHash,
      ipHash: context.ipHash,
    });
    return {
      token: createSessionToken(sessionId, this.config.sessionSecret),
      csrfToken: csrfToken(),
      sessionId,
      user,
      organization,
    };
  }

  private verifySessionToken(token: string): string | null {
    return parseSessionToken(token, this.config.sessionSecret);
  }

  // ---------------------------------------------------------------- organisation
  async overview(actor: Actor): Promise<Overview> {
    this.authorize(actor, 'org.read');
    const org = await this.requireOrg(actor.orgId);
    const projects = await this.store.listProjects(actor.orgId);
    const at = nowIso(this.now());
    await this.store.expireCredentials(actor.orgId, at);
    const counts = {
      members: await this.store.countUsers(actor.orgId),
      issuers: await this.store.countIssuers(actor.orgId),
      activeKeys: await this.store.countActiveIssuerKeys(actor.orgId),
      verifiers: await this.store.countVerifiers(actor.orgId),
      policies: await this.store.countPolicies(actor.orgId),
      credentials: await this.store.countCredentials(actor.orgId),
      challenges: await this.store.countChallenges(actor.orgId),
    };
    const usage = await this.store.usageSummary(actor.orgId, ['verification', 'issuance', 'challenge'], dayWindow(this.now()));
    const recentAudit = can(actor, 'audit.read') ? await this.store.listAudit(actor.orgId, 8) : [];
    return {
      organization: org,
      projects,
      counts,
      setup: [
        { id: 'project', label: 'Create a project', done: projects.length > 0, href: '/enterprise/settings' },
        { id: 'issuer', label: 'Register an issuer', done: counts.issuers > 0, href: '/enterprise/issuers' },
        { id: 'policy', label: 'Publish a trust policy', done: counts.policies > 0, href: '/enterprise/verifiers' },
        { id: 'verifier', label: 'Create a verifier application', done: counts.verifiers > 0, href: '/enterprise/verifiers' },
        { id: 'credential', label: 'Issue a credential', done: counts.credentials > 0, href: '/enterprise/credentials' },
        { id: 'verification', label: 'Run a verification', done: usage[0]!.count > 0, href: '/enterprise/verify' },
      ],
      usage: usage.map((item) => ({ metric: item.metric, count: item.count, limit: item.limit })),
      recentAudit,
      version: ENTERPRISE_VERSION,
      warning: ENTERPRISE_WARNING,
    };
  }

  async updateOrganization(actor: Actor, input: { name?: string }): Promise<Organization> {
    this.authorize(actor, 'org.manage');
    if (input.name !== undefined) {
      const name = z.string().trim().min(2).max(80).parse(input.name);
      await this.store.updateOrganization(actor.orgId, { name });
    }
    return this.requireOrg(actor.orgId);
  }

  // ---------------------------------------------------------------- members
  async listMembers(actor: Actor): Promise<User[]> {
    this.authorize(actor, 'member.read');
    return this.store.listUsers(actor.orgId);
  }

  async inviteMember(actor: Actor, input: { email: string; name: string; role: Role }): Promise<{ user: User; inviteToken: string; expiresAt: string }> {
    this.authorize(actor, 'member.manage');
    const parsed = z
      .object({
        email: z.string().trim().toLowerCase().regex(EMAIL_PATTERN),
        name: z.string().trim().min(1).max(80),
        role: roleSchema,
      })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Member details are invalid.', parsed.error.issues);
    if (parsed.data.role === 'owner') throw new EnterpriseError(403, 'ROLE_NOT_ASSIGNABLE', 'Ownership cannot be granted through an invite.');
    this.assertRoleAuthority(actor, parsed.data.role);
    const existing = await this.store.usersByEmail(parsed.data.email);
    if (existing.some((user) => user.orgId === actor.orgId)) {
      throw new EnterpriseError(409, 'MEMBER_EXISTS', 'This person is already a member of the organisation.');
    }
    const at = this.now();
    const inviteToken = randomToken(24);
    const expiresAt = nowIso(at + 72 * 3_600_000);
    const user: User = {
      id: randomId(),
      orgId: actor.orgId,
      email: parsed.data.email,
      name: parsed.data.name,
      role: parsed.data.role,
      status: 'invited',
      createdAt: nowIso(at),
      lastLoginAt: null,
    };
    await this.store.createUser({
      ...user,
      inviteHash: hashToken(inviteToken),
      inviteExpiresAt: expiresAt,
    });
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'member.invited',
      targetType: 'user',
      targetId: user.id,
      outcome: 'success',
      metadata: { role: user.role },
    });
    return { user, inviteToken, expiresAt };
  }

  async updateMemberRole(actor: Actor, userId: string, role: Role): Promise<User> {
    this.authorize(actor, 'member.manage');
    if (!roleSchema.safeParse(role).success) throw new EnterpriseError(422, 'INVALID_ROLE', 'Unknown role.');
    if (role === 'owner' && actor.role !== 'owner') throw new EnterpriseError(403, 'ROLE_NOT_ASSIGNABLE', 'Only an owner can grant ownership.');
    this.assertRoleAuthority(actor, role);
    const target = await this.store.user(userId);
    if (!target || target.orgId !== actor.orgId) throw new EnterpriseError(404, 'MEMBER_NOT_FOUND', 'Member not found.');
    if (target.role === 'owner' && actor.role !== 'owner') throw new EnterpriseError(403, 'ROLE_NOT_ASSIGNABLE', 'Only an owner can change an owner.');
    if (target.role === 'owner' && role !== 'owner' && target.status === 'active') {
      await this.assertNotLastOwner(actor.orgId);
    }
    await this.store.updateUserRole(actor.orgId, userId, role);
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'member.role_changed',
      targetType: 'user',
      targetId: userId,
      outcome: 'success',
      metadata: { role, previousRole: target.role },
    });
    return { ...target, role };
  }

  private async assertNotLastOwner(orgId: string): Promise<void> {
    const members = await this.store.listUsers(orgId);
    const activeOwners = members.filter((member) => member.role === 'owner' && member.status === 'active');
    if (activeOwners.length <= 1) {
      throw new EnterpriseError(409, 'LAST_OWNER', 'An organisation must keep at least one active owner.');
    }
  }

  async setMemberStatus(actor: Actor, userId: string, status: 'active' | 'disabled'): Promise<User> {
    this.authorize(actor, 'member.manage');
    const target = await this.store.user(userId);
    if (!target || target.orgId !== actor.orgId) throw new EnterpriseError(404, 'MEMBER_NOT_FOUND', 'Member not found.');
    if (target.role === 'owner' && actor.role !== 'owner') throw new EnterpriseError(403, 'ROLE_NOT_ASSIGNABLE', 'Only an owner can disable an owner.');
    if (target.id === actor.userId && status === 'disabled') throw new EnterpriseError(409, 'SELF_DISABLE', 'You cannot disable your own account.');
    if (target.role === 'owner' && target.status === 'active' && status === 'disabled') {
      await this.assertNotLastOwner(actor.orgId);
    }
    await this.store.updateUserStatus(actor.orgId, userId, status);
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: status === 'disabled' ? 'member.disabled' : 'member.enabled',
      targetType: 'user',
      targetId: userId,
      outcome: 'success',
      metadata: { role: target.role },
    });
    return { ...target, status };
  }

  // ---------------------------------------------------------------- projects
  async listProjects(actor: Actor): Promise<Project[]> {
    this.authorize(actor, 'project.read');
    return this.store.listProjects(actor.orgId);
  }

  async createProject(actor: Actor, input: { name: string; environment: 'sandbox' | 'production' }): Promise<Project> {
    this.authorize(actor, 'project.manage');
    const parsed = z
      .object({ name: z.string().trim().min(2).max(60), environment: z.enum(['sandbox', 'production']) })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Project details are invalid.');
    const slug = `${slugify(parsed.data.name)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4)}`;
    const project: Project = {
      id: randomId(),
      orgId: actor.orgId,
      name: parsed.data.name,
      slug,
      environment: parsed.data.environment,
      status: 'active',
      createdAt: nowIso(this.now()),
    };
    await this.store.createProject(project);
    await this.audit({
      orgId: actor.orgId,
      projectId: project.id,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'project.created',
      targetType: 'project',
      targetId: project.id,
      outcome: 'success',
      metadata: { environment: project.environment },
    });
    return project;
  }

  // ---------------------------------------------------------------- issuers
  async listIssuers(actor: Actor): Promise<Array<Issuer & { keys: IssuerKey[]; statusList: StatusList | null }>> {
    this.authorize(actor, 'issuer.read');
    const issuers = await this.store.listIssuers(actor.orgId);
    const out: Array<Issuer & { keys: IssuerKey[]; statusList: StatusList | null }> = [];
    for (const issuer of issuers) {
      out.push({
        ...issuer,
        keys: await this.store.issuerKeys(actor.orgId, issuer.id),
        statusList: (await this.store.statusList(actor.orgId, issuer.id, 'credential')) ?? null,
      });
    }
    return out;
  }

  async registerIssuer(actor: Actor, input: { name: string; projectId?: string | null }): Promise<{ issuer: Issuer; key: IssuerKey; warning: string }> {
    this.authorize(actor, 'issuer.manage');
    const parsed = z
      .object({ name: z.string().trim().min(2).max(80), projectId: z.string().uuid().nullable().optional() })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Issuer details are invalid.', parsed.error.issues);
    if (!this.config.masterKey) {
      throw new EnterpriseError(
        503,
        'KMS_NOT_CONFIGURED',
        'Software key management requires RIVICQ_ENTERPRISE_MASTER_KEY. External KMS/HSM adapters are not implemented.',
      );
    }
    if (parsed.data.projectId) {
      const project = await this.store.project(actor.orgId, parsed.data.projectId);
      if (!project) throw new EnterpriseError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    const at = nowIso(this.now());
    const pair = generateKeyPair();
    const did = keyPairToDidKey(pair.publicKey);
    const issuer: Issuer = {
      id: randomId(),
      orgId: actor.orgId,
      projectId: parsed.data.projectId ?? null,
      name: parsed.data.name,
      did,
      status: 'active',
      kmsProvider: 'software',
      createdAt: at,
      disabledAt: null,
    };
    const keyId = randomId();
    const kid = `${did.slice(-12)}#${keyId.slice(0, 8)}`;
    const sealed = await sealValue(pair.privateKey, this.config.masterKey, `${actor.orgId}:${issuer.id}:${keyId}`);
    await this.store.createIssuer(issuer);
    await this.store.createIssuerKey({
      id: keyId,
      issuerId: issuer.id,
      orgId: actor.orgId,
      kid,
      publicKey: pair.publicKey,
      algorithm: 'secp256k1-ECDSA-SHA256',
      createdAt: at,
      privateKeyIv: sealed.iv,
      privateKeyCiphertext: sealed.ciphertext,
    });
    await this.store.ensureStatusList(
      {
        id: randomId(),
        orgId: actor.orgId,
        issuerId: issuer.id,
        purpose: 'credential',
        sizeBits: this.statusListBits,
        version: 0,
        updatedAt: at,
      },
      emptyStatusBits(this.statusListBits),
    );
    await this.audit({
      orgId: actor.orgId,
      projectId: issuer.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'issuer.registered',
      targetType: 'issuer',
      targetId: issuer.id,
      outcome: 'success',
      metadata: { kms: issuer.kmsProvider, algorithm: 'secp256k1' },
    });
    const key = (await this.store.activeIssuerKey(actor.orgId, issuer.id))!;
    return { issuer, key, warning: 'Software-managed demo issuer key. Not suitable for production identity assurance.' };
  }

  async rotateIssuerKey(actor: Actor, issuerId: string): Promise<IssuerKey> {
    this.authorize(actor, 'issuer.key.rotate');
    if (!this.config.masterKey) throw new EnterpriseError(503, 'KMS_NOT_CONFIGURED', 'Software key management is not configured.');
    const issuer = await this.store.issuer(actor.orgId, issuerId);
    if (!issuer) throw new EnterpriseError(404, 'ISSUER_NOT_FOUND', 'Issuer not found.');
    if (issuer.status !== 'active') throw new EnterpriseError(409, 'ISSUER_DISABLED', 'Re-enable the issuer before rotating keys.');
    const at = nowIso(this.now());
    const pair = generateKeyPair();
    const keyId = randomId();
    const kid = `${issuer.did.slice(-12)}#${keyId.slice(0, 8)}`;
    const sealed = await sealValue(pair.privateKey, this.config.masterKey, `${actor.orgId}:${issuer.id}:${keyId}`);
    await this.store.retireIssuerKey(actor.orgId, issuer.id, at);
    await this.store.createIssuerKey({
      id: keyId,
      issuerId: issuer.id,
      orgId: actor.orgId,
      kid,
      publicKey: pair.publicKey,
      algorithm: 'secp256k1-ECDSA-SHA256',
      createdAt: at,
      privateKeyIv: sealed.iv,
      privateKeyCiphertext: sealed.ciphertext,
    });
    await this.audit({
      orgId: actor.orgId,
      projectId: issuer.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'issuer.key_rotated',
      targetType: 'issuer',
      targetId: issuer.id,
      outcome: 'success',
      metadata: { kid },
    });
    return (await this.store.activeIssuerKey(actor.orgId, issuer.id))!;
  }

  async disableIssuer(actor: Actor, issuerId: string): Promise<void> {
    this.authorize(actor, 'issuer.disable');
    const issuer = await this.store.issuer(actor.orgId, issuerId);
    if (!issuer) throw new EnterpriseError(404, 'ISSUER_NOT_FOUND', 'Issuer not found.');
    const at = nowIso(this.now());
    await this.store.updateIssuerStatus(actor.orgId, issuerId, 'disabled', at);
    const key = await this.store.activeIssuerKey(actor.orgId, issuerId);
    if (key) await this.store.disableIssuerKey(actor.orgId, key.id, at);
    await this.audit({
      orgId: actor.orgId,
      projectId: issuer.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'issuer.disabled',
      targetType: 'issuer',
      targetId: issuerId,
      outcome: 'success',
      metadata: { emergency: true },
    });
  }

  async enableIssuer(actor: Actor, issuerId: string): Promise<void> {
    this.authorize(actor, 'issuer.disable');
    const issuer = await this.store.issuer(actor.orgId, issuerId);
    if (!issuer) throw new EnterpriseError(404, 'ISSUER_NOT_FOUND', 'Issuer not found.');
    const active = await this.store.activeIssuerKey(actor.orgId, issuerId);
    if (!active) throw new EnterpriseError(409, 'NO_ACTIVE_KEY', 'Rotate a new key before re-enabling the issuer.');
    await this.store.updateIssuerStatus(actor.orgId, issuerId, 'active', null);
    await this.audit({
      orgId: actor.orgId,
      projectId: issuer.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'issuer.enabled',
      targetType: 'issuer',
      targetId: issuerId,
      outcome: 'success',
      metadata: {},
    });
  }

  async statusListToken(actor: Actor, issuerId: string): Promise<{ token: string; list: StatusList; kid: string; publicKey: string; bits: string }> {
    this.authorize(actor, 'issuer.read');
    const issuer = await this.store.issuer(actor.orgId, issuerId);
    if (!issuer) throw new EnterpriseError(404, 'ISSUER_NOT_FOUND', 'Issuer not found.');
    const list = await this.store.statusList(actor.orgId, issuerId, 'credential');
    if (!list) throw new EnterpriseError(404, 'STATUS_LIST_NOT_FOUND', 'No status list exists for this issuer.');
    const key = await this.store.activeIssuerKey(actor.orgId, issuerId);
    if (!key) throw new EnterpriseError(409, 'NO_ACTIVE_KEY', 'Issuer has no active key.');
    const secrets = await this.store.issuerKeySecrets(key.id);
    if (!secrets || !this.config.masterKey) {
      throw new EnterpriseError(501, 'EXTERNAL_SIGNER_REQUIRED', 'This key is managed by an external KMS/HSM adapter that is not implemented.');
    }
    const privateKey = await openValue(
      { iv: secrets.iv, ciphertext: secrets.ciphertext },
      this.config.masterKey,
      `${actor.orgId}:${issuer.id}:${key.id}`,
    );
    const { bits } = await this.store.statusListBits(list.id);
    const payload = {
      typ: 'rivicq-status-list+jwt',
      version: 1,
      iss: issuer.did,
      sub: list.id,
      iat: Math.floor(this.now() / 1000),
      exp: Math.floor(this.now() / 1000) + 3600,
      statusList: { bits: toBase64Url(bits), size: list.sizeBits, purpose: list.purpose, version: list.version },
    };
    const encoded = toBase64Url(new TextEncoder().encode(canonicalPayload(payload)));
    const signature = signDetached(encoded, privateKey);
    return {
      token: `${encoded}.${signature}`,
      list,
      kid: key.kid,
      publicKey: key.publicKey,
      bits: toBase64Url(bits),
    };
  }

  // ---------------------------------------------------------------- verifiers and policies
  async listVerifiers(actor: Actor): Promise<Verifier[]> {
    this.authorize(actor, 'verifier.read');
    return this.store.listVerifiers(actor.orgId);
  }

  async createVerifier(actor: Actor, input: { name: string; policyId?: string | null; projectId?: string | null }): Promise<Verifier> {
    this.authorize(actor, 'verifier.manage');
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(80),
        policyId: z.string().uuid().nullable().optional(),
        projectId: z.string().uuid().nullable().optional(),
      })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Verifier details are invalid.');
    if (parsed.data.policyId) {
      const policy = await this.store.policy(actor.orgId, parsed.data.policyId);
      if (!policy) throw new EnterpriseError(404, 'POLICY_NOT_FOUND', 'Policy not found.');
      if (policy.status !== 'published') throw new EnterpriseError(409, 'POLICY_NOT_PUBLISHED', 'Attach a published policy.');
    }
    const verifier = {
      id: randomId(),
      orgId: actor.orgId,
      projectId: parsed.data.projectId ?? null,
      name: parsed.data.name,
      did: `did:web:enterprise.rivicq.local:verifier:${randomId()}`,
      policyId: parsed.data.policyId ?? null,
      status: 'active' as const,
      createdAt: nowIso(this.now()),
    };
    await this.store.createVerifier(verifier);
    await this.audit({
      orgId: actor.orgId,
      projectId: verifier.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'verifier.created',
      targetType: 'verifier',
      targetId: verifier.id,
      outcome: 'success',
      metadata: { policyId: verifier.policyId ?? 'none' },
    });
    return verifier;
  }

  async updateVerifier(actor: Actor, id: string, input: { policyId?: string | null; status?: 'active' | 'disabled' }): Promise<Verifier> {
    this.authorize(actor, 'verifier.manage');
    const verifier = await this.store.verifier(actor.orgId, id);
    if (!verifier) throw new EnterpriseError(404, 'VERIFIER_NOT_FOUND', 'Verifier not found.');
    if (input.policyId) {
      const policy = await this.store.policy(actor.orgId, input.policyId);
      if (!policy) throw new EnterpriseError(404, 'POLICY_NOT_FOUND', 'Policy not found.');
      if (policy.status !== 'published') throw new EnterpriseError(409, 'POLICY_NOT_PUBLISHED', 'Attach a published policy.');
    }
    await this.store.updateVerifier(actor.orgId, id, {
      ...(input.policyId !== undefined ? { policyId: input.policyId } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    });
    await this.audit({
      orgId: actor.orgId,
      projectId: verifier.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'verifier.updated',
      targetType: 'verifier',
      targetId: id,
      outcome: 'success',
      metadata: { policyId: input.policyId ?? verifier.policyId ?? 'none', status: input.status ?? verifier.status },
    });
    return (await this.store.verifier(actor.orgId, id))!;
  }

  async listPolicies(actor: Actor): Promise<TrustPolicy[]> {
    this.authorize(actor, 'policy.read');
    return this.store.listPolicies(actor.orgId);
  }

  async createPolicy(actor: Actor, input: { name: string; rules: TrustPolicyRules }): Promise<TrustPolicy> {
    this.authorize(actor, 'policy.manage');
    const parsed = z
      .object({ name: z.string().trim().min(2).max(80), rules: policyRulesSchema })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Policy is invalid.', parsed.error.issues);
    await this.assertIssuersBelong(actor.orgId, parsed.data.rules.allowedIssuerIds);
    const policy: TrustPolicy = {
      id: randomId(),
      orgId: actor.orgId,
      name: parsed.data.name,
      version: 1,
      status: 'draft',
      rules: parsed.data.rules,
      createdBy: actor.userId ?? actor.apiKeyId ?? 'system',
      createdAt: nowIso(this.now()),
      publishedAt: null,
    };
    await this.store.createPolicy(policy);
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'policy.created',
      targetType: 'policy',
      targetId: policy.id,
      outcome: 'success',
      metadata: { version: policy.version },
    });
    return policy;
  }

  async updatePolicy(actor: Actor, id: string, rules: TrustPolicyRules): Promise<TrustPolicy> {
    this.authorize(actor, 'policy.manage');
    const policy = await this.store.policy(actor.orgId, id);
    if (!policy) throw new EnterpriseError(404, 'POLICY_NOT_FOUND', 'Policy not found.');
    const parsed = policyRulesSchema.safeParse(rules);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Policy rules are invalid.', parsed.error.issues);
    await this.assertIssuersBelong(actor.orgId, parsed.data.allowedIssuerIds);
    await this.store.updatePolicyRules(actor.orgId, id, parsed.data);
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'policy.revised',
      targetType: 'policy',
      targetId: id,
      outcome: 'success',
      metadata: { version: policy.version + 1 },
    });
    return (await this.store.policy(actor.orgId, id))!;
  }

  async publishPolicy(actor: Actor, id: string): Promise<TrustPolicy> {
    this.authorize(actor, 'policy.manage');
    const policy = await this.store.policy(actor.orgId, id);
    if (!policy) throw new EnterpriseError(404, 'POLICY_NOT_FOUND', 'Policy not found.');
    await this.store.publishPolicy(actor.orgId, id, nowIso(this.now()));
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'policy.published',
      targetType: 'policy',
      targetId: id,
      outcome: 'success',
      metadata: { version: policy.version },
    });
    return (await this.store.policy(actor.orgId, id))!;
  }

  // ---------------------------------------------------------------- credentials
  async listCredentials(actor: Actor): Promise<CredentialRecord[]> {
    this.authorize(actor, 'credential.read');
    await this.store.expireCredentials(actor.orgId, nowIso(this.now()));
    return this.store.listCredentials(actor.orgId);
  }

  async issueCredential(
    actor: Actor,
    input: {
      issuerId: string;
      holderPublicKey: string;
      holderDid?: string;
      schema: string;
      attributes: Array<{ name: string; value: string | number | boolean }>;
      expiresInDays?: number;
    },
  ): Promise<{ credential: Credential; vault: AttributeVaultEntry[]; record: CredentialRecord; warning: string }> {
    this.authorize(actor, 'credential.issue');
    const parsed = z
      .object({
        issuerId: z.string().uuid(),
        holderPublicKey: z.string().min(60).max(140),
        holderDid: z.string().min(20).max(200).optional(),
        schema: z.string().trim().min(2).max(80),
        attributes: z.array(attributeSchema).min(1).max(MAX_ATTRIBUTES),
        expiresInDays: z.number().int().min(1).max(3650).optional(),
      })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Credential request is invalid.', parsed.error.issues);
    await this.assertQuota(actor, 'issuance');
    const issuer = await this.store.issuer(actor.orgId, parsed.data.issuerId);
    if (!issuer) throw new EnterpriseError(404, 'ISSUER_NOT_FOUND', 'Issuer not found.');
    if (issuer.status !== 'active') throw new EnterpriseError(409, 'ISSUER_DISABLED', 'Issuer is disabled.');
    const key = await this.store.activeIssuerKey(actor.orgId, issuer.id);
    if (!key) throw new EnterpriseError(409, 'NO_ACTIVE_KEY', 'Issuer has no active signing key.');
    const secrets = await this.store.issuerKeySecrets(key.id);
    if (!secrets || !this.config.masterKey) {
      throw new EnterpriseError(501, 'EXTERNAL_SIGNER_REQUIRED', 'External KMS/HSM signing is not implemented.');
    }
    const privateKey = await openValue(
      { iv: secrets.iv, ciphertext: secrets.ciphertext },
      this.config.masterKey,
      `${actor.orgId}:${issuer.id}:${key.id}`,
    );
    const issuedAt = nowIso(this.now());
    const issued = issueCredential({
      issuerPrivateKey: privateKey,
      issuerId: issuer.did,
      holderPublicKey: parsed.data.holderPublicKey,
      ...(parsed.data.holderDid ? { holderDid: parsed.data.holderDid } : {}),
      attributes: parsed.data.attributes,
      schema: parsed.data.schema,
      issuedAt,
    });
    const list = await this.store.statusList(actor.orgId, issuer.id, 'credential');
    if (!list) throw new EnterpriseError(500, 'STATUS_LIST_MISSING', 'Issuer status list is missing.');
    const expiresAt = nowIso(this.now() + (parsed.data.expiresInDays ?? this.credentialTtlDays) * 86_400_000);
    let index = -1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidate = randomStatusIndex(list.sizeBits);
      if (!(await this.store.statusIndexInUse(list.id, candidate))) {
        index = candidate;
        break;
      }
    }
    if (index < 0) throw new EnterpriseError(503, 'STATUS_INDEX_EXHAUSTED', 'Could not allocate a status index.');
    const record: CredentialRecord = {
      id: issued.credential.id,
      orgId: actor.orgId,
      projectId: issuer.projectId,
      issuerId: issuer.id,
      issuerKeyId: key.id,
      schema: parsed.data.schema,
      holderDid: issued.credential.holderDid,
      holderPublicKey: issued.credential.holderPublicKey,
      status: 'active',
      issuedAt,
      expiresAt,
      revokedAt: null,
      statusListId: list.id,
      statusIndex: index,
    };
    try {
      await this.store.createCredential(record);
    } catch {
      throw new EnterpriseError(409, 'CREDENTIAL_CONFLICT', 'Credential id or status index collision. Retry the issuance.');
    }
    await this.store.incrementUsage(actor.orgId, issuer.projectId ?? 'org', 'issuance', dayWindow(this.now()));
    await this.audit({
      orgId: actor.orgId,
      projectId: record.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'credential.issued',
      targetType: 'credential',
      targetId: record.id,
      outcome: 'success',
      metadata: { schema: record.schema, issuerId: issuer.id, expiresAt },
    });
    return {
      credential: issued.credential,
      vault: issued.vault,
      record,
      warning:
        'The attribute vault contains the private openings for this credential. It is returned once, never stored server-side. Deliver it to the holder over a trusted channel.',
    };
  }

  async revokeCredential(actor: Actor, credentialId: string): Promise<CredentialRecord> {
    this.authorize(actor, 'credential.revoke');
    const record = await this.store.credential(actor.orgId, credentialId);
    if (!record) throw new EnterpriseError(404, 'CREDENTIAL_NOT_FOUND', 'Credential not found.');
    if (record.status === 'revoked') return record;
    const at = nowIso(this.now());
    for (let attempt = 0; attempt < 5; attempt++) {
      const { bits, version } = await this.store.statusListBits(record.statusListId);
      writeStatusBit(bits, record.statusIndex, true);
      if (await this.store.updateStatusListBits(record.statusListId, version, bits, at)) break;
      if (attempt === 4) throw new EnterpriseError(503, 'STATUS_LIST_CONTENTION', 'Status list is under heavy write contention. Retry.');
    }
    await this.store.revokeCredential(actor.orgId, credentialId, at);
    await this.audit({
      orgId: actor.orgId,
      projectId: record.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'credential.revoked',
      targetType: 'credential',
      targetId: credentialId,
      outcome: 'success',
      metadata: { issuerId: record.issuerId, reason: 'administrative' },
    });
    return (await this.store.credential(actor.orgId, credentialId))!;
  }

  // ---------------------------------------------------------------- verification
  async createChallenge(
    actor: Actor,
    input: { verifierId?: string | null; purpose?: 'credential' | 'passport'; ttlSeconds?: number },
  ): Promise<{ challengeId: string; nonce: string; expiresAt: string; purpose: string; policyId: string | null }> {
    this.authorize(actor, 'verification.create');
    await this.assertQuota(actor, 'challenge');
    const parsed = z
      .object({
        verifierId: z.string().uuid().nullable().optional(),
        purpose: z.enum(['credential', 'passport']).optional(),
        ttlSeconds: z.number().int().min(30).max(900).optional(),
      })
      .safeParse(input ?? {});
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Challenge request is invalid.');
    let policyId: string | null = null;
    let projectId: string | null = actor.projectId ?? null;
    if (parsed.data.verifierId) {
      const verifier = await this.store.verifier(actor.orgId, parsed.data.verifierId);
      if (!verifier || verifier.status !== 'active') throw new EnterpriseError(404, 'VERIFIER_NOT_FOUND', 'Verifier not found or disabled.');
      policyId = verifier.policyId;
      projectId = verifier.projectId ?? projectId;
    }
    const nonce = randomToken(32);
    const challengeId = randomId();
    const ttl = parsed.data.ttlSeconds ?? this.challengeTtlSeconds;
    const expiresAt = nowIso(this.now() + ttl * 1000);
    await this.store.createChallenge({
      id: challengeId,
      orgId: actor.orgId,
      projectId,
      verifierId: parsed.data.verifierId ?? null,
      policyId,
      purpose: parsed.data.purpose ?? 'credential',
      nonceHash: sha256Hex(nonce),
      expiresAt,
      createdAt: nowIso(this.now()),
    });
    await this.store.incrementUsage(actor.orgId, projectId ?? 'org', 'challenge', dayWindow(this.now()));
    return { challengeId, nonce, expiresAt, purpose: parsed.data.purpose ?? 'credential', policyId };
  }

  async verifyPresentation(
    actor: Actor,
    input: { challengeId: string; nonce: string; presentation: unknown; policyId?: string | null },
  ): Promise<{
    valid: boolean;
    reason?: string;
    requestId: string;
    disclosed: string[];
    issuerId?: string;
    policyId?: string;
    durationMs: number;
  }> {
    this.authorize(actor, 'verification.create');
    const started = performance.now();
    const parsed = z
      .object({
        challengeId: z.string().uuid(),
        nonce: z.string().min(16).max(200),
        presentation: z.unknown(),
        policyId: z.string().uuid().nullable().optional(),
      })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'Verification request is invalid.', parsed.error.issues);
    await this.assertQuota(actor, 'verification');
    const requestId = randomId();
    const challenge = await this.store.challenge(actor.orgId, parsed.data.challengeId);
    if (!challenge) throw new EnterpriseError(404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');
    if (actor.projectId && challenge.projectId && actor.projectId !== challenge.projectId) {
      throw new EnterpriseError(403, 'PROJECT_SCOPE', 'This API key is bound to a different project.');
    }
    if (challenge.consumedAt || Date.parse(challenge.expiresAt) <= this.now()) {
      await this.audit({
        orgId: actor.orgId,
        projectId: challenge.projectId,
        actorType: actor.apiKeyId ? 'api-key' : 'user',
        actorId: actor.userId ?? actor.apiKeyId ?? 'system',
        action: 'verification.replay_rejected',
        targetType: 'challenge',
        targetId: parsed.data.challengeId,
        outcome: 'denied',
        metadata: { reason: challenge.consumedAt ? 'challenge_consumed' : 'challenge_expired', requestId },
      });
      throw new EnterpriseError(409, 'CHALLENGE_CONSUMED', 'This challenge was already used or has expired.');
    }
    if (!constantTimeEqualHex(challenge.nonceHash, sha256Hex(parsed.data.nonce))) {
      await this.audit({
        orgId: actor.orgId,
        projectId: challenge.projectId,
        actorType: actor.apiKeyId ? 'api-key' : 'user',
        actorId: actor.userId ?? actor.apiKeyId ?? 'system',
        action: 'verification.nonce_mismatch',
        targetType: 'challenge',
        targetId: parsed.data.challengeId,
        outcome: 'denied',
        metadata: { reason: 'nonce_mismatch', requestId },
      });
      throw new EnterpriseError(409, 'NONCE_MISMATCH', 'The supplied nonce does not match the issued challenge.');
    }
    const consumed = await this.store.consumeChallenge(
      actor.orgId,
      parsed.data.challengeId,
      sha256Hex(parsed.data.nonce),
      nowIso(this.now()),
    );
    if (!consumed) {
      await this.audit({
        orgId: actor.orgId,
        projectId: challenge.projectId,
        actorType: actor.apiKeyId ? 'api-key' : 'user',
        actorId: actor.userId ?? actor.apiKeyId ?? 'system',
        action: 'verification.replay_rejected',
        targetType: 'challenge',
        targetId: parsed.data.challengeId,
        outcome: 'denied',
        metadata: { reason: 'challenge_consumed_or_expired', requestId },
      });
      throw new EnterpriseError(409, 'CHALLENGE_CONSUMED', 'This challenge was already used, expired or does not match the nonce.');
    }
    const policyId = parsed.data.policyId ?? challenge.policyId;
    const policy = policyId ? await this.store.policy(actor.orgId, policyId) : undefined;
    if (policyId && !policy) throw new EnterpriseError(404, 'POLICY_NOT_FOUND', 'Trust policy not found.');
    if (policy && policy.status !== 'published') throw new EnterpriseError(409, 'POLICY_NOT_PUBLISHED', 'The trust policy is not published.');

    const outcome = await this.evaluatePresentation(actor, parsed.data.presentation, parsed.data.nonce, policy, challenge.projectId);
    await this.store.incrementUsage(actor.orgId, challenge.projectId ?? 'org', 'verification', dayWindow(this.now()));
    await this.audit({
      orgId: actor.orgId,
      projectId: challenge.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'verification.completed',
      targetType: 'credential',
      targetId: outcome.credentialId ?? 'unknown',
      outcome: outcome.valid ? 'success' : 'denied',
      metadata: {
        requestId,
        reason: sanitizeAuditReason(outcome.reason ?? 'ok'),
        policyId: policyId ?? 'none',
        durationMs: Math.round(performance.now() - started),
        disclosed: outcome.disclosed.length,
      },
    });
    return {
      valid: outcome.valid,
      ...(outcome.reason ? { reason: outcome.reason } : {}),
      requestId,
      disclosed: outcome.disclosed,
      ...(outcome.issuerId ? { issuerId: outcome.issuerId } : {}),
      ...(policyId ? { policyId } : {}),
      durationMs: Math.round((performance.now() - started) * 100) / 100,
    };
  }

  private async evaluatePresentation(
    actor: Actor,
    presentation: unknown,
    nonce: string,
    policy: TrustPolicy | undefined,
    projectId: string | null,
  ): Promise<{ valid: boolean; reason?: string; disclosed: string[]; issuerId?: string; credentialId?: string }> {
    const candidate = presentation as Partial<CredentialPresentation> | null;
    if (!candidate || typeof candidate !== 'object') return { valid: false, reason: 'presentation_missing', disclosed: [] };
    if (candidate.nonce !== nonce) return { valid: false, reason: 'nonce_mismatch', disclosed: [] };
    const credentialId = typeof candidate.credential?.id === 'string' ? candidate.credential.id : undefined;
    const record = credentialId ? await this.store.credential(actor.orgId, credentialId) : undefined;
    if (!record) return { valid: false, reason: 'credential_not_registered', disclosed: [], ...(credentialId ? { credentialId } : {}) };
    if (record.projectId && projectId && record.projectId !== projectId) {
      return { valid: false, reason: 'project_scope_mismatch', disclosed: [], credentialId, issuerId: record.issuerId };
    }
    const issuer = await this.store.issuer(actor.orgId, record.issuerId);
    if (!issuer || issuer.status !== 'active') {
      return { valid: false, reason: 'issuer_disabled', disclosed: [], credentialId, issuerId: record.issuerId };
    }
    const key = await this.store.issuerKeyByPublicKey(actor.orgId, candidate.credential?.issuerPublicKey ?? '');
    if (!key || key.issuerId !== issuer.id || key.status === 'disabled') {
      return { valid: false, reason: 'issuer_key_untrusted', disclosed: [], credentialId, issuerId: issuer.id };
    }
    if (policy?.rules.allowedIssuerIds && !policy.rules.allowedIssuerIds.includes(issuer.id)) {
      return { valid: false, reason: 'issuer_not_allowed', disclosed: [], credentialId, issuerId: issuer.id };
    }
    if (policy?.rules.allowedSchemas && !policy.rules.allowedSchemas.includes(record.schema)) {
      return { valid: false, reason: 'schema_not_allowed', disclosed: [], credentialId, issuerId: issuer.id };
    }
    if (policy?.rules.maxCredentialAgeDays !== undefined) {
      const ageDays = (this.now() - Date.parse(record.issuedAt)) / 86_400_000;
      if (!Number.isFinite(ageDays) || ageDays > policy.rules.maxCredentialAgeDays) {
        return { valid: false, reason: 'credential_too_old', disclosed: [], credentialId, issuerId: issuer.id };
      }
    }
    if (record.status === 'revoked') return { valid: false, reason: 'credential_revoked', disclosed: [], credentialId, issuerId: issuer.id };
    if (record.status === 'expired' || Date.parse(record.expiresAt) <= this.now()) {
      return { valid: false, reason: 'credential_expired', disclosed: [], credentialId, issuerId: issuer.id };
    }
    if (policy?.rules.requireStatusList) {
      const { bits } = await this.store.statusListBits(record.statusListId);
      if (readStatusBit(bits, record.statusIndex)) {
        return { valid: false, reason: 'status_list_revoked', disclosed: [], credentialId, issuerId: issuer.id };
      }
    }
    const verification = verifyCredentialPresentation(presentation, { trustedIssuers: [key.publicKey] });
    if (!verification.valid) {
      return { valid: false, reason: verification.reason ?? 'presentation_invalid', disclosed: [], credentialId, issuerId: issuer.id };
    }
    const disclosed = Object.keys(verification.disclosed ?? {});
    const required = policy?.rules.requiredAttributes ?? [];
    const missing = required.filter((attribute) => !disclosed.includes(attribute));
    if (missing.length > 0) {
      return {
        valid: false,
        reason: `missing_required_attributes:${missing.join(',')}`,
        disclosed,
        credentialId,
        issuerId: issuer.id,
      };
    }
    return { valid: true, disclosed, credentialId, issuerId: issuer.id };
  }

  // ---------------------------------------------------------------- api keys
  async listApiKeys(actor: Actor): Promise<ApiKeyRecord[]> {
    this.authorize(actor, 'apikey.read');
    return this.store.listApiKeys(actor.orgId);
  }

  async createApiKey(
    actor: Actor,
    input: { name: string; role?: Role; scopes?: Permission[]; projectId?: string | null; expiresInDays?: number },
  ): Promise<{ key: ApiKeyRecord; token: string; warning: string }> {
    this.authorize(actor, 'apikey.manage');
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(60),
        role: roleSchema.optional(),
        scopes: z.array(permissionSchema).max(30).optional(),
        projectId: z.string().uuid().nullable().optional(),
        expiresInDays: z.number().int().min(1).max(730).optional(),
      })
      .safeParse(input);
    if (!parsed.success) throw new EnterpriseError(422, 'VALIDATION_ERROR', 'API key request is invalid.', parsed.error.issues);
    const role = parsed.data.role ?? 'developer';
    if (role === 'owner' && actor.role !== 'owner') throw new EnterpriseError(403, 'ROLE_NOT_ASSIGNABLE', 'Only an owner can create an owner key.');
    this.assertRoleAuthority(actor, role);
    if (parsed.data.projectId) {
      const project = await this.store.project(actor.orgId, parsed.data.projectId);
      if (!project) throw new EnterpriseError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    const material = createApiKey('live');
    const at = nowIso(this.now());
    const key: ApiKeyRecord = {
      id: randomId(),
      orgId: actor.orgId,
      projectId: parsed.data.projectId ?? null,
      name: parsed.data.name,
      prefix: material.prefix,
      role,
      scopes: parsed.data.scopes ?? [],
      status: 'active',
      createdAt: at,
      lastUsedAt: null,
      expiresAt: parsed.data.expiresInDays ? nowIso(this.now() + parsed.data.expiresInDays * 86_400_000) : null,
    };
    await this.store.createApiKey({
      id: key.id,
      orgId: key.orgId,
      projectId: key.projectId,
      name: key.name,
      prefix: key.prefix,
      secretHash: material.hash,
      role: key.role,
      scopes: key.scopes,
      createdAt: at,
      expiresAt: key.expiresAt,
    });
    await this.audit({
      orgId: actor.orgId,
      projectId: key.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'apikey.created',
      targetType: 'api-key',
      targetId: key.id,
      outcome: 'success',
      metadata: { role: key.role, scopes: key.scopes.length },
    });
    return { key, token: material.token, warning: 'The API key secret is shown once. Store it in a secret manager; it is never retrievable again.' };
  }

  async revokeApiKey(actor: Actor, id: string): Promise<void> {
    this.authorize(actor, 'apikey.manage');
    const keys = await this.store.listApiKeys(actor.orgId);
    const key = keys.find((candidate) => candidate.id === id);
    if (!key) throw new EnterpriseError(404, 'API_KEY_NOT_FOUND', 'API key not found.');
    await this.store.revokeApiKey(actor.orgId, id, nowIso(this.now()));
    await this.audit({
      orgId: actor.orgId,
      projectId: key.projectId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'apikey.revoked',
      targetType: 'api-key',
      targetId: id,
      outcome: 'success',
      metadata: { role: key.role },
    });
  }

  // ---------------------------------------------------------------- audit and usage
  async listAudit(actor: Actor, limit: number, before?: string): Promise<AuditEvent[]> {
    this.authorize(actor, 'audit.read');
    return this.store.listAudit(actor.orgId, limit, before);
  }

  async usage(actor: Actor): Promise<{ windowStart: string; items: Array<{ metric: string; count: number; limit: number | null }>; breakdown: Array<{ metric: string; projectId: string; count: number }> }> {
    this.authorize(actor, 'usage.read');
    const windowStart = dayWindow(this.now());
    const summary = await this.store.usageSummary(actor.orgId, ['verification', 'issuance', 'challenge'], windowStart);
    return {
      windowStart,
      items: summary.map((item) => ({ metric: item.metric, count: item.count, limit: item.limit })),
      breakdown: await this.store.usageBreakdown(actor.orgId, windowStart),
    };
  }

  async setQuota(actor: Actor, metric: 'verification' | 'issuance' | 'challenge', dailyLimit: number): Promise<void> {
    this.authorize(actor, 'org.manage');
    const limit = z.number().int().min(0).max(1_000_000).parse(dailyLimit);
    await this.store.setQuota(actor.orgId, metric, limit);
    await this.audit({
      orgId: actor.orgId,
      actorType: actor.apiKeyId ? 'api-key' : 'user',
      actorId: actor.userId ?? actor.apiKeyId ?? 'system',
      action: 'quota.updated',
      targetType: 'quota',
      targetId: metric,
      outcome: 'success',
      metadata: { metric, limit },
    });
  }

  async complianceReport(actor: Actor, options: { frameworks?: readonly string[] } = {}): Promise<ComplianceReport> {
    this.authorize(actor, 'audit.read');
    const organization = await this.requireOrg(actor.orgId);
    const at = nowIso(this.now());
    await this.store.expireCredentials(actor.orgId, at);
    const [users, issuersRaw, policies, verifiersRaw, credentials, apiKeys, audit, verificationOutcomes] = await Promise.all([
      this.store.listUsers(actor.orgId),
      this.store.listIssuers(actor.orgId),
      this.store.listPolicies(actor.orgId),
      this.store.listVerifiers(actor.orgId),
      this.store.listCredentials(actor.orgId),
      this.store.listApiKeys(actor.orgId),
      this.store.auditTotals(actor.orgId),
      this.store.verificationOutcomes(actor.orgId),
    ]);
    const issuers: ComplianceSnapshot['issuers'] = [];
    for (const issuer of issuersRaw) {
      const [keys, statusList] = await Promise.all([
        this.store.issuerKeys(actor.orgId, issuer.id),
        this.store.statusList(actor.orgId, issuer.id, 'credential'),
      ]);
      issuers.push({
        status: issuer.status,
        kmsProvider: issuer.kmsProvider,
        keys: keys.map((key) => ({ status: key.status, algorithm: key.algorithm, managed: key.managed })),
        hasStatusList: Boolean(statusList),
        statusListBits: statusList ? statusList.sizeBits : null,
      });
    }
    const policyStatuses = new Map(policies.map((policy) => [policy.id, policy.status]));
    const snapshot: ComplianceSnapshot = {
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        plan: organization.plan,
      },
      generatedAt: at,
      statusListDefaultBits: this.statusListBits,
      persistence: this.config.persistence ?? 'unknown',
      members: users.map((user) => ({ role: user.role, status: user.status })),
      issuers,
      policies: policies.map((policy) => ({ status: policy.status })),
      verifiers: verifiersRaw.map((verifier) => ({
        status: verifier.status,
        policyStatus: verifier.policyId ? (policyStatuses.get(verifier.policyId) ?? null) : null,
      })),
      credentials: credentials.map((credential) => ({ status: credential.status })),
      apiKeys: apiKeys.map((key) => ({ role: key.role, scopes: key.scopes, status: key.status, expiresAt: key.expiresAt })),
      audit: { totalEvents: audit.total, byAction: audit.byAction },
      verificationOutcomes,
    };
    try {
      return evaluateCompliance(snapshot, options);
    } catch (error) {
      if (error instanceof ComplianceFrameworkError) {
        throw new EnterpriseError(422, error.code, error.message, error.details);
      }
      throw error;
    }
  }

  // ---------------------------------------------------------------- helpers
  authorize(actor: Actor, permission: Permission): void {
    if (!can(actor, permission)) {
      throw new EnterpriseError(403, 'FORBIDDEN', `The ${actor.role} role is not permitted to perform ${permission}.`);
    }
  }

  private assertRoleAuthority(actor: Actor, role: Role): void {
    if (ROLE_RANK[role] > ROLE_RANK[actor.role]) {
      throw new EnterpriseError(403, 'ROLE_ESCALATION', `A ${actor.role} cannot grant the ${role} role.`);
    }
  }

  private async assertIssuersBelong(orgId: string, issuerIds?: string[]): Promise<void> {
    if (!issuerIds) return;
    for (const id of issuerIds) {
      const issuer = await this.store.issuer(orgId, id);
      if (!issuer) throw new EnterpriseError(422, 'ISSUER_NOT_FOUND', `Issuer ${id} does not belong to this organisation.`);
    }
  }

  private async assertQuota(actor: Actor, metric: string): Promise<void> {
    const limit = await this.store.quota(actor.orgId, metric);
    if (limit === null) return;
    const used = await this.store.usage(actor.orgId, metric, dayWindow(this.now()));
    if (used >= limit) {
      throw new EnterpriseError(429, 'QUOTA_EXCEEDED', `The daily ${metric} quota of ${limit} has been reached.`);
    }
  }

  private async requireOrg(orgId: string): Promise<Organization> {
    const org = await this.store.organization(orgId);
    if (!org) throw new EnterpriseError(404, 'ORG_NOT_FOUND', 'Organisation not found.');
    return org;
  }

  private async audit(input: {
    orgId: string;
    projectId?: string | null;
    actorType: AuditEvent['actorType'];
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    outcome: AuditEvent['outcome'];
    metadata: Record<string, unknown>;
  }): Promise<void> {
    await this.store.appendAudit({
      id: randomId(),
      orgId: input.orgId,
      projectId: input.projectId ?? null,
      actorType: input.actorType,
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      outcome: input.outcome,
      metadata: safeMeta(input.metadata),
      createdAt: nowIso(this.now()),
    });
  }
}

export function verifyStatusListToken(
  token: string,
  publicKey: string,
): { valid: boolean; reason?: string; payload?: Record<string, unknown> } {
  try {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return { valid: false, reason: 'malformed_token' };
    if (!verifyDetached(encoded, signature, publicKey)) return { valid: false, reason: 'invalid_signature' };
    const json = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as Record<string, unknown>;
    return { valid: true, payload: json };
  } catch {
    return { valid: false, reason: 'unreadable_token' };
  }
}

