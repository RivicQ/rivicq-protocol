export interface SqlStatement {
  sql: string;
  params?: unknown[];
}

export interface SqlDriver {
  readonly kind: 'sqlite' | 'd1';
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  batch(statements: SqlStatement[]): Promise<void>;
  close(): Promise<void>;
}

type SqlValue = string | number | bigint | null | Uint8Array;

function normalize(params: unknown[] = []): SqlValue[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') return value;
    if (value instanceof Uint8Array) return value;
    return String(value);
  });
}

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL,
    plan TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    status TEXT NOT NULL,
    password_hash TEXT,
    password_salt TEXT,
    invite_hash TEXT,
    invite_expires_at TEXT,
    created_at TEXT NOT NULL,
    last_login_at TEXT,
    UNIQUE (org_id, email)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_org ON users(org_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    org_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    user_agent_hash TEXT,
    ip_hash TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    environment TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (org_id, slug)
  )`,
  `CREATE TABLE IF NOT EXISTS issuers (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    name TEXT NOT NULL,
    did TEXT NOT NULL,
    status TEXT NOT NULL,
    kms_provider TEXT NOT NULL,
    created_at TEXT NOT NULL,
    disabled_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_issuers_org ON issuers(org_id)`,
  `CREATE TABLE IF NOT EXISTS issuer_keys (
    id TEXT PRIMARY KEY,
    issuer_id TEXT NOT NULL,
    org_id TEXT NOT NULL,
    kid TEXT NOT NULL,
    public_key TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    retired_at TEXT,
    private_key_iv TEXT,
    private_key_ciphertext TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_issuer_keys_issuer ON issuer_keys(issuer_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_issuer_keys_public ON issuer_keys(org_id, public_key)`,
  `CREATE TABLE IF NOT EXISTS verifiers (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    name TEXT NOT NULL,
    did TEXT NOT NULL,
    policy_id TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_verifiers_org ON verifiers(org_id)`,
  `CREATE TABLE IF NOT EXISTS policies (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    name TEXT NOT NULL,
    version INTEGER NOT NULL,
    status TEXT NOT NULL,
    rules_json TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    published_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_policies_org ON policies(org_id)`,
  `CREATE TABLE IF NOT EXISTS credentials (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    issuer_id TEXT NOT NULL,
    issuer_key_id TEXT NOT NULL,
    schema TEXT NOT NULL,
    holder_did TEXT NOT NULL,
    holder_public_key TEXT NOT NULL,
    status TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    status_list_id TEXT NOT NULL,
    status_index INTEGER NOT NULL,
    UNIQUE (status_list_id, status_index)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_credentials_org ON credentials(org_id)`,
  `CREATE TABLE IF NOT EXISTS status_lists (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    issuer_id TEXT NOT NULL,
    purpose TEXT NOT NULL,
    size_bits INTEGER NOT NULL,
    bits_b64 TEXT NOT NULL,
    version INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (issuer_id, purpose)
  )`,
  `CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL,
    secret_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    scopes_json TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_used_at TEXT,
    expires_at TEXT,
    revoked_at TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_prefix ON api_keys(prefix)`,
  `CREATE TABLE IF NOT EXISTS challenges (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    verifier_id TEXT,
    policy_id TEXT,
    purpose TEXT NOT NULL,
    nonce_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_challenges_org ON challenges(org_id)`,
  `CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    project_id TEXT,
    actor_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    outcome TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_events(org_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS usage_counters (
    org_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    metric TEXT NOT NULL,
    window_start TEXT NOT NULL,
    count INTEGER NOT NULL,
    PRIMARY KEY (org_id, project_id, metric, window_start)
  )`,
  `CREATE TABLE IF NOT EXISTS quotas (
    org_id TEXT NOT NULL,
    metric TEXT NOT NULL,
    daily_limit INTEGER NOT NULL,
    PRIMARY KEY (org_id, metric)
  )`,
];

export async function ensureSchema(driver: SqlDriver): Promise<void> {
  await driver.batch(SCHEMA_STATEMENTS.map((sql) => ({ sql })));
}

export async function createSqliteDriver(file: string): Promise<SqlDriver> {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  const driver: SqlDriver = {
    kind: 'sqlite',
    async all<T>(sql: string, params: unknown[] = []) {
      const statement = db.prepare(sql);
      return statement.all(...normalize(params)) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const statement = db.prepare(sql);
      return statement.get(...normalize(params)) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      const statement = db.prepare(sql);
      const result = statement.run(...normalize(params));
      return { changes: Number(result.changes ?? 0) };
    },
    async batch(statements: SqlStatement[]) {
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const statement of statements) {
          db.prepare(statement.sql).run(...normalize(statement.params));
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async close() {
      db.close();
    },
  };
  await ensureSchema(driver);
  return driver;
}

interface D1Result {
  success: boolean;
  results?: unknown[];
  meta?: { changes?: number };
}

export interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      all<T = unknown>(): Promise<{ results?: T[] }>;
      first<T = unknown>(): Promise<T | null>;
      run(): Promise<D1Result>;
    };
    all<T = unknown>(): Promise<{ results?: T[] }>;
    first<T = unknown>(): Promise<T | null>;
    run(): Promise<D1Result>;
  };
  batch(statements: unknown[]): Promise<D1Result[]>;
}

export function createD1Driver(d1: D1Like): SqlDriver {
  return {
    kind: 'd1',
    async all<T>(sql: string, params: unknown[] = []) {
      const bound = params.length > 0 ? d1.prepare(sql).bind(...normalize(params)) : d1.prepare(sql);
      const result = await bound.all<T>();
      return (result.results ?? []) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const bound = params.length > 0 ? d1.prepare(sql).bind(...normalize(params)) : d1.prepare(sql);
      const value = await bound.first<T>();
      return (value ?? undefined) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      const bound = params.length > 0 ? d1.prepare(sql).bind(...normalize(params)) : d1.prepare(sql);
      const result = await bound.run();
      return { changes: Number(result.meta?.changes ?? 0) };
    },
    async batch(statements: SqlStatement[]) {
      const prepared = statements.map((statement) =>
        statement.params && statement.params.length > 0
          ? d1.prepare(statement.sql).bind(...normalize(statement.params))
          : d1.prepare(statement.sql),
      );
      await d1.batch(prepared);
    },
    async close() {
      // D1 bindings are managed by the platform.
    },
  };
}
