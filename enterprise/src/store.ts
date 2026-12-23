import { fromBase64Url, randomBytes, toBase64Url } from '@rivicq/protocol-core';
import type { SqlDriver, SqlStatement } from './db';
import type {
  ApiKeyRecord,
  AuditEvent,
  ChallengeRecord,
  CredentialRecord,
  Environment,
  Issuer,
  IssuerKey,
  Organization,
  Permission,
  Project,
  Role,
  StatusList,
  TrustPolicy,
  TrustPolicyRules,
  UsageSummary,
  User,
  Verifier,
} from './types';

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error(`Expected string column ${key}.`);
  return value;
}

function nullableText(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

function num(row: Row, key: string): number {
  const value = row[key];
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function json<T>(row: Row, key: string, fallback: T): T {
  try {
    const value = row[key];
    return typeof value === 'string' ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

export function dayWindow(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function toUser(row: Row): User {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    email: text(row, 'email'),
    name: text(row, 'name'),
    role: text(row, 'role') as Role,
    status: text(row, 'status') as User['status'],
    createdAt: text(row, 'created_at'),
    lastLoginAt: nullableText(row, 'last_login_at'),
  };
}

function toOrganization(row: Row): Organization {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    slug: text(row, 'slug'),
    status: text(row, 'status') as Organization['status'],
    plan: text(row, 'plan') as Organization['plan'],
    createdAt: text(row, 'created_at'),
  };
}

function toProject(row: Row): Project {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    name: text(row, 'name'),
    slug: text(row, 'slug'),
    environment: text(row, 'environment') as Environment,
    status: text(row, 'status') as Project['status'],
    createdAt: text(row, 'created_at'),
  };
}

function toIssuer(row: Row): Issuer {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    name: text(row, 'name'),
    did: text(row, 'did'),
    status: text(row, 'status') as Issuer['status'],
    kmsProvider: text(row, 'kms_provider') as Issuer['kmsProvider'],
    createdAt: text(row, 'created_at'),
    disabledAt: nullableText(row, 'disabled_at'),
  };
}

function toIssuerKey(row: Row): IssuerKey {
  return {
    id: text(row, 'id'),
    issuerId: text(row, 'issuer_id'),
    orgId: text(row, 'org_id'),
    kid: text(row, 'kid'),
    publicKey: text(row, 'public_key'),
    algorithm: text(row, 'algorithm'),
    status: text(row, 'status') as IssuerKey['status'],
    createdAt: text(row, 'created_at'),
    retiredAt: nullableText(row, 'retired_at'),
    managed: Boolean(row['private_key_ciphertext']),
  };
}

function toVerifier(row: Row): Verifier {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    name: text(row, 'name'),
    did: text(row, 'did'),
    policyId: nullableText(row, 'policy_id'),
    status: text(row, 'status') as Verifier['status'],
    createdAt: text(row, 'created_at'),
  };
}

function toPolicy(row: Row): TrustPolicy {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    name: text(row, 'name'),
    version: num(row, 'version'),
    status: text(row, 'status') as TrustPolicy['status'],
    rules: json<TrustPolicyRules>(row, 'rules_json', {}),
    createdBy: text(row, 'created_by'),
    createdAt: text(row, 'created_at'),
    publishedAt: nullableText(row, 'published_at'),
  };
}

function toCredential(row: Row): CredentialRecord {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    issuerId: text(row, 'issuer_id'),
    issuerKeyId: text(row, 'issuer_key_id'),
    schema: text(row, 'schema'),
    holderDid: text(row, 'holder_did'),
    holderPublicKey: text(row, 'holder_public_key'),
    status: text(row, 'status') as CredentialRecord['status'],
    issuedAt: text(row, 'issued_at'),
    expiresAt: text(row, 'expires_at'),
    revokedAt: nullableText(row, 'revoked_at'),
    statusListId: text(row, 'status_list_id'),
    statusIndex: num(row, 'status_index'),
  };
}

function toStatusList(row: Row): StatusList {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    issuerId: text(row, 'issuer_id'),
    purpose: text(row, 'purpose'),
    sizeBits: num(row, 'size_bits'),
    version: num(row, 'version'),
    updatedAt: text(row, 'updated_at'),
  };
}

function toApiKey(row: Row): ApiKeyRecord {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    name: text(row, 'name'),
    prefix: text(row, 'prefix'),
    role: text(row, 'role') as Role,
    scopes: json<Permission[]>(row, 'scopes_json', []),
    status: text(row, 'status') as ApiKeyRecord['status'],
    createdAt: text(row, 'created_at'),
    lastUsedAt: nullableText(row, 'last_used_at'),
    expiresAt: nullableText(row, 'expires_at'),
  };
}

function toChallenge(row: Row): ChallengeRecord {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    verifierId: nullableText(row, 'verifier_id'),
    policyId: nullableText(row, 'policy_id'),
    purpose: text(row, 'purpose') as ChallengeRecord['purpose'],
    nonceHash: text(row, 'nonce_hash'),
    expiresAt: text(row, 'expires_at'),
    consumedAt: nullableText(row, 'consumed_at'),
    createdAt: text(row, 'created_at'),
  };
}

function toAudit(row: Row): AuditEvent {
  return {
    id: text(row, 'id'),
    orgId: text(row, 'org_id'),
    projectId: nullableText(row, 'project_id'),
    actorType: text(row, 'actor_type') as AuditEvent['actorType'],
    actorId: text(row, 'actor_id'),
    action: text(row, 'action'),
    targetType: text(row, 'target_type'),
    targetId: text(row, 'target_id'),
    outcome: text(row, 'outcome') as AuditEvent['outcome'],
    metadata: json<AuditEvent['metadata']>(row, 'metadata_json', {}),
    createdAt: text(row, 'created_at'),
  };
}

export class EnterpriseStore {
  constructor(readonly driver: SqlDriver) {}

  // ---------------------------------------------------------------- organisations
  async createOrganization(org: Organization): Promise<void> {
    await this.driver.run(
      `INSERT INTO organizations (id, name, slug, status, plan, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [org.id, org.name, org.slug, org.status, org.plan, org.createdAt],
    );
  }

  async organization(id: string): Promise<Organization | undefined> {
    const row = await this.driver.get(`SELECT * FROM organizations WHERE id = ?`, [id]);
    return row ? toOrganization(row) : undefined;
  }

  async organizationBySlug(slug: string): Promise<Organization | undefined> {
    const row = await this.driver.get(`SELECT * FROM organizations WHERE slug = ?`, [slug]);
    return row ? toOrganization(row) : undefined;
  }

  async updateOrganization(id: string, patch: { name?: string; status?: string }): Promise<void> {
    if (patch.name !== undefined) await this.driver.run(`UPDATE organizations SET name = ? WHERE id = ?`, [patch.name, id]);
    if (patch.status !== undefined) await this.driver.run(`UPDATE organizations SET status = ? WHERE id = ?`, [patch.status, id]);
  }

  async countOrganizations(): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM organizations`);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- users
  async createUser(input: {
    id: string;
    orgId: string;
    email: string;
    name: string;
    role: Role;
    status: User['status'];
    passwordHash?: string | null;
    passwordSalt?: string | null;
    inviteHash?: string | null;
    inviteExpiresAt?: string | null;
    createdAt: string;
  }): Promise<void> {
    await this.driver.run(
      `INSERT INTO users (id, org_id, email, name, role, status, password_hash, password_salt, invite_hash, invite_expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        input.orgId,
        input.email.toLowerCase(),
        input.name,
        input.role,
        input.status,
        input.passwordHash ?? null,
        input.passwordSalt ?? null,
        input.inviteHash ?? null,
        input.inviteExpiresAt ?? null,
        input.createdAt,
      ],
    );
  }

  async user(id: string): Promise<User | undefined> {
    const row = await this.driver.get(`SELECT * FROM users WHERE id = ?`, [id]);
    return row ? toUser(row) : undefined;
  }

  async userWithSecrets(id: string): Promise<(User & { passwordHash: string | null; passwordSalt: string | null }) | undefined> {
    const row = await this.driver.get(`SELECT * FROM users WHERE id = ?`, [id]);
    if (!row) return undefined;
    return {
      ...toUser(row),
      passwordHash: nullableText(row, 'password_hash'),
      passwordSalt: nullableText(row, 'password_salt'),
    };
  }

  async usersByEmail(email: string): Promise<Array<User & { passwordHash: string | null; passwordSalt: string | null }>> {
    const rows = await this.driver.all(`SELECT * FROM users WHERE email = ?`, [email.toLowerCase()]);
    return rows.map((row) => ({
      ...toUser(row),
      passwordHash: nullableText(row, 'password_hash'),
      passwordSalt: nullableText(row, 'password_salt'),
    }));
  }

  async userByInviteHash(hash: string): Promise<(User & { inviteExpiresAt: string | null }) | undefined> {
    const row = await this.driver.get(`SELECT * FROM users WHERE invite_hash = ?`, [hash]);
    if (!row) return undefined;
    return { ...toUser(row), inviteExpiresAt: nullableText(row, 'invite_expires_at') };
  }

  async listUsers(orgId: string): Promise<User[]> {
    const rows = await this.driver.all(`SELECT * FROM users WHERE org_id = ? ORDER BY created_at ASC`, [orgId]);
    return rows.map(toUser);
  }

  async updateUserRole(orgId: string, id: string, role: Role): Promise<number> {
    const result = await this.driver.run(`UPDATE users SET role = ? WHERE org_id = ? AND id = ?`, [role, orgId, id]);
    return result.changes;
  }

  async updateUserStatus(orgId: string, id: string, status: User['status']): Promise<number> {
    const result = await this.driver.run(`UPDATE users SET status = ? WHERE org_id = ? AND id = ?`, [status, orgId, id]);
    return result.changes;
  }

  async setUserPassword(id: string, hash: string, salt: string): Promise<void> {
    await this.driver.run(
      `UPDATE users SET password_hash = ?, password_salt = ?, status = 'active', invite_hash = NULL, invite_expires_at = NULL WHERE id = ?`,
      [hash, salt, id],
    );
  }

  async setUserInvite(id: string, inviteHash: string, inviteExpiresAt: string): Promise<void> {
    await this.driver.run(`UPDATE users SET invite_hash = ?, invite_expires_at = ?, status = 'invited' WHERE id = ?`, [
      inviteHash,
      inviteExpiresAt,
      id,
    ]);
  }

  async touchLogin(id: string, at: string): Promise<void> {
    await this.driver.run(`UPDATE users SET last_login_at = ? WHERE id = ?`, [at, id]);
  }

  async countUsers(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM users WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- sessions
  async createSession(input: {
    id: string;
    userId: string;
    orgId: string;
    createdAt: string;
    expiresAt: string;
    userAgentHash: string | null;
    ipHash: string | null;
  }): Promise<void> {
    await this.driver.run(
      `INSERT INTO sessions (id, user_id, org_id, created_at, expires_at, user_agent_hash, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.id, input.userId, input.orgId, input.createdAt, input.expiresAt, input.userAgentHash, input.ipHash],
    );
  }

  async session(id: string): Promise<
    | {
        id: string;
        userId: string;
        orgId: string;
        expiresAt: string;
        revokedAt: string | null;
      }
    | undefined
  > {
    const row = await this.driver.get(`SELECT * FROM sessions WHERE id = ?`, [id]);
    if (!row) return undefined;
    return {
      id: text(row, 'id'),
      userId: text(row, 'user_id'),
      orgId: text(row, 'org_id'),
      expiresAt: text(row, 'expires_at'),
      revokedAt: nullableText(row, 'revoked_at'),
    };
  }

  async revokeSession(id: string, at: string): Promise<void> {
    await this.driver.run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [at, id]);
  }

  async listSessions(userId: string): Promise<Array<{ id: string; createdAt: string; expiresAt: string; revokedAt: string | null }>> {
    const rows = await this.driver.all(`SELECT * FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`, [userId]);
    return rows.map((row) => ({
      id: text(row, 'id'),
      createdAt: text(row, 'created_at'),
      expiresAt: text(row, 'expires_at'),
      revokedAt: nullableText(row, 'revoked_at'),
    }));
  }

  // ---------------------------------------------------------------- projects
  async createProject(project: Project): Promise<void> {
    await this.driver.run(
      `INSERT INTO projects (id, org_id, name, slug, environment, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [project.id, project.orgId, project.name, project.slug, project.environment, project.status, project.createdAt],
    );
  }

  async listProjects(orgId: string): Promise<Project[]> {
    const rows = await this.driver.all(`SELECT * FROM projects WHERE org_id = ? ORDER BY created_at ASC`, [orgId]);
    return rows.map(toProject);
  }

  async project(orgId: string, id: string): Promise<Project | undefined> {
    const row = await this.driver.get(`SELECT * FROM projects WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toProject(row) : undefined;
  }

  // ---------------------------------------------------------------- issuers
  async createIssuer(issuer: Issuer): Promise<void> {
    await this.driver.run(
      `INSERT INTO issuers (id, org_id, project_id, name, did, status, kms_provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [issuer.id, issuer.orgId, issuer.projectId, issuer.name, issuer.did, issuer.status, issuer.kmsProvider, issuer.createdAt],
    );
  }

  async listIssuers(orgId: string): Promise<Issuer[]> {
    const rows = await this.driver.all(`SELECT * FROM issuers WHERE org_id = ? ORDER BY created_at ASC`, [orgId]);
    return rows.map(toIssuer);
  }

  async issuer(orgId: string, id: string): Promise<Issuer | undefined> {
    const row = await this.driver.get(`SELECT * FROM issuers WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toIssuer(row) : undefined;
  }

  async updateIssuerStatus(orgId: string, id: string, status: Issuer['status'], disabledAt: string | null): Promise<number> {
    const result = await this.driver.run(`UPDATE issuers SET status = ?, disabled_at = ? WHERE org_id = ? AND id = ?`, [
      status,
      disabledAt,
      orgId,
      id,
    ]);
    return result.changes;
  }

  async countIssuers(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM issuers WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- issuer keys
  async createIssuerKey(input: {
    id: string;
    issuerId: string;
    orgId: string;
    kid: string;
    publicKey: string;
    algorithm: string;
    createdAt: string;
    privateKeyIv?: string | null;
    privateKeyCiphertext?: string | null;
  }): Promise<void> {
    await this.driver.run(
      `INSERT INTO issuer_keys (id, issuer_id, org_id, kid, public_key, algorithm, status, created_at, private_key_iv, private_key_ciphertext)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      [
        input.id,
        input.issuerId,
        input.orgId,
        input.kid,
        input.publicKey,
        input.algorithm,
        input.createdAt,
        input.privateKeyIv ?? null,
        input.privateKeyCiphertext ?? null,
      ],
    );
  }

  async issuerKeys(orgId: string, issuerId: string): Promise<IssuerKey[]> {
    const rows = await this.driver.all(`SELECT * FROM issuer_keys WHERE org_id = ? AND issuer_id = ? ORDER BY created_at DESC`, [
      orgId,
      issuerId,
    ]);
    return rows.map(toIssuerKey);
  }

  async activeIssuerKey(orgId: string, issuerId: string): Promise<IssuerKey | undefined> {
    const row = await this.driver.get(`SELECT * FROM issuer_keys WHERE org_id = ? AND issuer_id = ? AND status = 'active' LIMIT 1`, [
      orgId,
      issuerId,
    ]);
    return row ? toIssuerKey(row) : undefined;
  }

  async issuerKeySecrets(id: string): Promise<{ iv: string; ciphertext: string } | undefined> {
    const row = await this.driver.get(`SELECT private_key_iv, private_key_ciphertext FROM issuer_keys WHERE id = ?`, [id]);
    if (!row) return undefined;
    const iv = nullableText(row, 'private_key_iv');
    const ciphertext = nullableText(row, 'private_key_ciphertext');
    return iv && ciphertext ? { iv, ciphertext } : undefined;
  }

  async issuerKeyByPublicKey(orgId: string, publicKey: string): Promise<IssuerKey | undefined> {
    const row = await this.driver.get(`SELECT * FROM issuer_keys WHERE org_id = ? AND public_key = ?`, [orgId, publicKey]);
    return row ? toIssuerKey(row) : undefined;
  }

  async retireIssuerKey(orgId: string, issuerId: string, at: string): Promise<number> {
    const result = await this.driver.run(
      `UPDATE issuer_keys SET status = 'retired', retired_at = ? WHERE org_id = ? AND issuer_id = ? AND status = 'active'`,
      [at, orgId, issuerId],
    );
    return result.changes;
  }

  async disableIssuerKey(orgId: string, keyId: string, at: string): Promise<number> {
    const result = await this.driver.run(`UPDATE issuer_keys SET status = 'disabled', retired_at = ? WHERE org_id = ? AND id = ?`, [
      at,
      orgId,
      keyId,
    ]);
    return result.changes;
  }

  async countActiveIssuerKeys(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(
      `SELECT COUNT(*) AS n FROM issuer_keys WHERE org_id = ? AND status = 'active'`,
      [orgId],
    );
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- verifiers
  async createVerifier(verifier: Verifier): Promise<void> {
    await this.driver.run(
      `INSERT INTO verifiers (id, org_id, project_id, name, did, policy_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [verifier.id, verifier.orgId, verifier.projectId, verifier.name, verifier.did, verifier.policyId, verifier.status, verifier.createdAt],
    );
  }

  async listVerifiers(orgId: string): Promise<Verifier[]> {
    const rows = await this.driver.all(`SELECT * FROM verifiers WHERE org_id = ? ORDER BY created_at ASC`, [orgId]);
    return rows.map(toVerifier);
  }

  async verifier(orgId: string, id: string): Promise<Verifier | undefined> {
    const row = await this.driver.get(`SELECT * FROM verifiers WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toVerifier(row) : undefined;
  }

  async updateVerifier(orgId: string, id: string, patch: { policyId?: string | null; status?: Verifier['status'] }): Promise<number> {
    if (patch.policyId !== undefined) {
      await this.driver.run(`UPDATE verifiers SET policy_id = ? WHERE org_id = ? AND id = ?`, [patch.policyId, orgId, id]);
    }
    if (patch.status !== undefined) {
      await this.driver.run(`UPDATE verifiers SET status = ? WHERE org_id = ? AND id = ?`, [patch.status, orgId, id]);
    }
    const row = await this.driver.get(`SELECT id FROM verifiers WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? 1 : 0;
  }

  async countVerifiers(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM verifiers WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- policies
  async createPolicy(policy: TrustPolicy): Promise<void> {
    await this.driver.run(
      `INSERT INTO policies (id, org_id, name, version, status, rules_json, created_by, created_at, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        policy.id,
        policy.orgId,
        policy.name,
        policy.version,
        policy.status,
        JSON.stringify(policy.rules),
        policy.createdBy,
        policy.createdAt,
        policy.publishedAt,
      ],
    );
  }

  async listPolicies(orgId: string): Promise<TrustPolicy[]> {
    const rows = await this.driver.all(`SELECT * FROM policies WHERE org_id = ? ORDER BY created_at ASC`, [orgId]);
    return rows.map(toPolicy);
  }

  async policy(orgId: string, id: string): Promise<TrustPolicy | undefined> {
    const row = await this.driver.get(`SELECT * FROM policies WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toPolicy(row) : undefined;
  }

  async updatePolicyRules(orgId: string, id: string, rules: TrustPolicyRules): Promise<number> {
    const result = await this.driver.run(
      `UPDATE policies SET rules_json = ?, version = version + 1, status = 'draft', published_at = NULL WHERE org_id = ? AND id = ?`,
      [JSON.stringify(rules), orgId, id],
    );
    return result.changes;
  }

  async publishPolicy(orgId: string, id: string, at: string): Promise<number> {
    const result = await this.driver.run(
      `UPDATE policies SET status = 'published', published_at = ? WHERE org_id = ? AND id = ?`,
      [at, orgId, id],
    );
    return result.changes;
  }

  async countPolicies(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM policies WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- credentials
  async createCredential(record: CredentialRecord): Promise<void> {
    await this.driver.run(
      `INSERT INTO credentials (id, org_id, project_id, issuer_id, issuer_key_id, schema, holder_did, holder_public_key, status, issued_at, expires_at, revoked_at, status_list_id, status_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.orgId,
        record.projectId,
        record.issuerId,
        record.issuerKeyId,
        record.schema,
        record.holderDid,
        record.holderPublicKey,
        record.status,
        record.issuedAt,
        record.expiresAt,
        record.revokedAt,
        record.statusListId,
        record.statusIndex,
      ],
    );
  }

  async listCredentials(orgId: string): Promise<CredentialRecord[]> {
    const rows = await this.driver.all(`SELECT * FROM credentials WHERE org_id = ? ORDER BY issued_at DESC LIMIT 200`, [orgId]);
    return rows.map(toCredential);
  }

  async credential(orgId: string, id: string): Promise<CredentialRecord | undefined> {
    const row = await this.driver.get(`SELECT * FROM credentials WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toCredential(row) : undefined;
  }

  async revokeCredential(orgId: string, id: string, at: string): Promise<number> {
    const result = await this.driver.run(
      `UPDATE credentials SET status = 'revoked', revoked_at = ? WHERE org_id = ? AND id = ? AND status = 'active'`,
      [at, orgId, id],
    );
    return result.changes;
  }

  async expireCredentials(orgId: string, at: string): Promise<void> {
    await this.driver.run(`UPDATE credentials SET status = 'expired' WHERE org_id = ? AND status = 'active' AND expires_at <= ?`, [orgId, at]);
  }

  async statusIndexInUse(statusListId: string, index: number): Promise<boolean> {
    const row = await this.driver.get(`SELECT 1 AS hit FROM credentials WHERE status_list_id = ? AND status_index = ?`, [statusListId, index]);
    return Boolean(row);
  }

  async countCredentials(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM credentials WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- status lists
  async ensureStatusList(list: StatusList, bits: Uint8Array): Promise<StatusList> {
    const existing = await this.statusList(list.orgId, list.issuerId, list.purpose);
    if (existing) return existing;
    await this.driver.run(
      `INSERT INTO status_lists (id, org_id, issuer_id, purpose, size_bits, bits_b64, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [list.id, list.orgId, list.issuerId, list.purpose, list.sizeBits, toBase64Url(bits), list.version, list.updatedAt],
    );
    return list;
  }

  async statusList(orgId: string, issuerId: string, purpose: string): Promise<StatusList | undefined> {
    const row = await this.driver.get(`SELECT * FROM status_lists WHERE org_id = ? AND issuer_id = ? AND purpose = ?`, [
      orgId,
      issuerId,
      purpose,
    ]);
    return row ? toStatusList(row) : undefined;
  }

  async statusListBits(listId: string): Promise<{ bits: Uint8Array; version: number }> {
    const row = await this.driver.get(`SELECT bits_b64, version FROM status_lists WHERE id = ?`, [listId]);
    if (!row) throw new Error('Status list not found.');
    return { bits: fromBase64Url(text(row, 'bits_b64')), version: num(row, 'version') };
  }

  async updateStatusListBits(listId: string, expectedVersion: number, bits: Uint8Array, at: string): Promise<boolean> {
    const result = await this.driver.run(
      `UPDATE status_lists SET bits_b64 = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?`,
      [toBase64Url(bits), at, listId, expectedVersion],
    );
    return result.changes === 1;
  }

  // ---------------------------------------------------------------- api keys
  async createApiKey(input: {
    id: string;
    orgId: string;
    projectId: string | null;
    name: string;
    prefix: string;
    secretHash: string;
    role: Role;
    scopes: Permission[];
    createdAt: string;
    expiresAt: string | null;
  }): Promise<void> {
    await this.driver.run(
      `INSERT INTO api_keys (id, org_id, project_id, name, prefix, secret_hash, role, scopes_json, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        input.id,
        input.orgId,
        input.projectId,
        input.name,
        input.prefix,
        input.secretHash,
        input.role,
        JSON.stringify(input.scopes),
        input.createdAt,
        input.expiresAt,
      ],
    );
  }

  async listApiKeys(orgId: string): Promise<ApiKeyRecord[]> {
    const rows = await this.driver.all(`SELECT * FROM api_keys WHERE org_id = ? ORDER BY created_at DESC`, [orgId]);
    return rows.map(toApiKey);
  }

  async apiKeyByPrefix(prefix: string): Promise<(ApiKeyRecord & { secretHash: string }) | undefined> {
    const row = await this.driver.get(`SELECT * FROM api_keys WHERE prefix = ?`, [prefix]);
    if (!row) return undefined;
    return { ...toApiKey(row), secretHash: text(row, 'secret_hash') };
  }

  async touchApiKey(id: string, at: string): Promise<void> {
    await this.driver.run(`UPDATE api_keys SET last_used_at = ? WHERE id = ?`, [at, id]);
  }

  async revokeApiKey(orgId: string, id: string, at: string): Promise<number> {
    const result = await this.driver.run(`UPDATE api_keys SET status = 'revoked', revoked_at = ? WHERE org_id = ? AND id = ?`, [
      at,
      orgId,
      id,
    ]);
    return result.changes;
  }

  // ---------------------------------------------------------------- challenges
  async createChallenge(input: {
    id: string;
    orgId: string;
    projectId: string | null;
    verifierId: string | null;
    policyId: string | null;
    purpose: ChallengeRecord['purpose'];
    nonceHash: string;
    expiresAt: string;
    createdAt: string;
  }): Promise<void> {
    await this.driver.run(
      `INSERT INTO challenges (id, org_id, project_id, verifier_id, policy_id, purpose, nonce_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        input.orgId,
        input.projectId,
        input.verifierId,
        input.policyId,
        input.purpose,
        input.nonceHash,
        input.expiresAt,
        input.createdAt,
      ],
    );
  }

  async challenge(orgId: string, id: string): Promise<ChallengeRecord | undefined> {
    const row = await this.driver.get(`SELECT * FROM challenges WHERE org_id = ? AND id = ?`, [orgId, id]);
    return row ? toChallenge(row) : undefined;
  }

  /**
   * Atomic single-use consumption. The UPDATE only matches an unconsumed,
   * unexpired challenge whose nonce hash matches, so two replicas sharing the
   * same database cannot both succeed.
   */
  async consumeChallenge(orgId: string, id: string, nonceHash: string, at: string): Promise<boolean> {
    const result = await this.driver.run(
      `UPDATE challenges SET consumed_at = ? WHERE org_id = ? AND id = ? AND consumed_at IS NULL AND expires_at > ? AND nonce_hash = ?`,
      [at, orgId, id, at, nonceHash],
    );
    return result.changes === 1;
  }

  async countChallenges(orgId: string): Promise<number> {
    const row = await this.driver.get<Row>(`SELECT COUNT(*) AS n FROM challenges WHERE org_id = ?`, [orgId]);
    return num(row ?? {}, 'n');
  }

  // ---------------------------------------------------------------- audit
  async appendAudit(event: AuditEvent): Promise<void> {
    await this.driver.run(
      `INSERT INTO audit_events (id, org_id, project_id, actor_type, actor_id, action, target_type, target_id, outcome, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.id,
        event.orgId,
        event.projectId,
        event.actorType,
        event.actorId,
        event.action,
        event.targetType,
        event.targetId,
        event.outcome,
        JSON.stringify(event.metadata),
        event.createdAt,
      ],
    );
  }

  async listAudit(orgId: string, limit = 50, before?: string): Promise<AuditEvent[]> {
    const capped = Math.min(200, Math.max(1, limit));
    const rows = before
      ? await this.driver.all(
          `SELECT * FROM audit_events WHERE org_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?`,
          [orgId, before, capped],
        )
      : await this.driver.all(`SELECT * FROM audit_events WHERE org_id = ? ORDER BY created_at DESC LIMIT ?`, [orgId, capped]);
    return rows.map(toAudit);
  }

  async auditTotals(orgId: string): Promise<{ total: number; byAction: Record<string, { success: number; denied: number; failure: number }> }> {
    const rows = await this.driver.all(
      `SELECT action, outcome, COUNT(*) AS n FROM audit_events WHERE org_id = ? GROUP BY action, outcome`,
      [orgId],
    );
    let total = 0;
    const byAction: Record<string, { success: number; denied: number; failure: number }> = {};
    for (const row of rows) {
      const action = text(row, 'action');
      const outcome = text(row, 'outcome');
      const count = num(row, 'n');
      const bucket = byAction[action] ?? { success: 0, denied: 0, failure: 0 };
      if (outcome === 'success' || outcome === 'denied' || outcome === 'failure') bucket[outcome] += count;
      byAction[action] = bucket;
      total += count;
    }
    return { total, byAction };
  }

  async verificationOutcomes(
    orgId: string,
  ): Promise<Array<{ outcome: 'success' | 'denied' | 'failure'; reason: string; count: number }>> {
    const rows = await this.driver.all(
      `SELECT outcome, COALESCE(json_extract(metadata_json, '$.reason'), 'unspecified') AS reason, COUNT(*) AS n
       FROM audit_events WHERE org_id = ? AND action = 'verification.completed'
       GROUP BY outcome, reason`,
      [orgId],
    );
    return rows.map((row) => {
      const outcome = text(row, 'outcome');
      return {
        outcome: outcome === 'success' || outcome === 'denied' || outcome === 'failure' ? outcome : 'failure',
        reason: text(row, 'reason'),
        count: num(row, 'n'),
      };
    });
  }

  // ---------------------------------------------------------------- usage and quotas
  async incrementUsage(orgId: string, projectId: string, metric: string, windowStart: string): Promise<void> {
    await this.driver.run(
      `INSERT INTO usage_counters (org_id, project_id, metric, window_start, count) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (org_id, project_id, metric, window_start) DO UPDATE SET count = count + 1`,
      [orgId, projectId, metric, windowStart],
    );
  }

  async usage(orgId: string, metric: string, windowStart: string): Promise<number> {
    const row = await this.driver.get<Row>(
      `SELECT COALESCE(SUM(count), 0) AS n FROM usage_counters WHERE org_id = ? AND metric = ? AND window_start = ?`,
      [orgId, metric, windowStart],
    );
    return num(row ?? {}, 'n');
  }

  async usageBreakdown(orgId: string, windowStart: string): Promise<Array<{ metric: string; projectId: string; count: number }>> {
    const rows = await this.driver.all(
      `SELECT metric, project_id, SUM(count) AS n FROM usage_counters WHERE org_id = ? AND window_start = ? GROUP BY metric, project_id`,
      [orgId, windowStart],
    );
    return rows.map((row) => ({ metric: text(row, 'metric'), projectId: text(row, 'project_id'), count: num(row, 'n') }));
  }

  async quota(orgId: string, metric: string): Promise<number | null> {
    const row = await this.driver.get<Row>(`SELECT daily_limit FROM quotas WHERE org_id = ? AND metric = ?`, [orgId, metric]);
    return row ? num(row, 'daily_limit') : null;
  }

  async setQuota(orgId: string, metric: string, dailyLimit: number): Promise<void> {
    await this.driver.run(
      `INSERT INTO quotas (org_id, metric, daily_limit) VALUES (?, ?, ?)
       ON CONFLICT (org_id, metric) DO UPDATE SET daily_limit = excluded.daily_limit`,
      [orgId, metric, dailyLimit],
    );
  }

  async usageSummary(orgId: string, metrics: string[], windowStart: string): Promise<UsageSummary[]> {
    const out: UsageSummary[] = [];
    for (const metric of metrics) {
      out.push({
        metric,
        windowStart,
        count: await this.usage(orgId, metric, windowStart),
        limit: await this.quota(orgId, metric),
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- maintenance
  async pruneExpiredChallenges(orgId: string, before: string): Promise<void> {
    await this.driver.run(`DELETE FROM challenges WHERE org_id = ? AND expires_at <= ?`, [orgId, before]);
  }

  async transaction(statements: SqlStatement[]): Promise<void> {
    await this.driver.batch(statements);
  }

  async close(): Promise<void> {
    await this.driver.close();
  }
}

export function randomStatusIndex(sizeBits: number): number {
  const bytes = randomBytes(4);
  const value = ((bytes[0] ?? 0) << 24) | ((bytes[1] ?? 0) << 16) | ((bytes[2] ?? 0) << 8) | (bytes[3] ?? 0);
  return Math.abs(value) % sizeBits;
}

export function readStatusBit(bits: Uint8Array, index: number): boolean {
  const byte = bits[Math.floor(index / 8)];
  if (byte === undefined) throw new Error('Status index outside the list.');
  return (byte & (1 << index % 8)) !== 0;
}

export function writeStatusBit(bits: Uint8Array, index: number, value: boolean): void {
  const offset = Math.floor(index / 8);
  const byte = bits[offset];
  if (byte === undefined) throw new Error('Status index outside the list.');
  bits[offset] = value ? byte | (1 << index % 8) : byte & ~(1 << index % 8);
}

export function emptyStatusBits(sizeBits: number): Uint8Array {
  return new Uint8Array(Math.ceil(sizeBits / 8));
}
