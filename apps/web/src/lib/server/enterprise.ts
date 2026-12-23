import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  EnterpriseService,
  EnterpriseStore,
  createD1Driver,
  createSqliteDriver,
  ensureSchema,
  type EnterpriseConfig,
  type SqlDriver,
} from '@rivicq/enterprise';

export class EnterpriseUnavailableError extends Error {
  readonly status = 503;
  readonly code = 'ENTERPRISE_STORE_UNAVAILABLE';
  constructor(message: string) {
    super(message);
    this.name = 'EnterpriseUnavailableError';
  }
}

export interface EnterpriseBundle {
  service: EnterpriseService;
  store: EnterpriseStore;
  driver: SqlDriver;
}

const globalStore = globalThis as unknown as {
  __rivicqEnterprise?: Promise<EnterpriseBundle>;
  __rivicqEnterpriseFingerprint?: string;
};

const DEV_SESSION_SECRET = 'rivicq-enterprise-development-session-secret-do-not-use-in-production';

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function enterpriseConfig(): EnterpriseConfig {
  const configuredSecret = process.env.RIVICQ_ENTERPRISE_SESSION_SECRET?.trim();
  if (isProduction() && (!configuredSecret || configuredSecret.length < 24)) {
    throw new EnterpriseUnavailableError(
      'RIVICQ_ENTERPRISE_SESSION_SECRET (at least 24 characters) must be configured in production.',
    );
  }
  const signupSetting = process.env.RIVICQ_ENTERPRISE_SIGNUP?.trim().toLowerCase();
  return {
    sessionSecret: configuredSecret && configuredSecret.length >= 24 ? configuredSecret : DEV_SESSION_SECRET,
    masterKey: process.env.RIVICQ_ENTERPRISE_MASTER_KEY?.trim() || null,
    signupEnabled: signupSetting === 'enabled' ? true : signupSetting === 'disabled' ? false : !isProduction(),
    sessionTtlHours: envInt('RIVICQ_ENTERPRISE_SESSION_HOURS', 12, 1, 72),
    statusListBits: envInt('RIVICQ_ENTERPRISE_STATUS_LIST_BITS', 16_384, 1_024, 131_072),
    challengeTtlSeconds: envInt('RIVICQ_ENTERPRISE_CHALLENGE_TTL_SECONDS', 300, 30, 900),
    credentialTtlDays: envInt('RIVICQ_ENTERPRISE_CREDENTIAL_TTL_DAYS', 365, 1, 3650),
    defaultQuotas: {
      verification: envInt('RIVICQ_ENTERPRISE_QUOTA_VERIFICATION', 1000, 0, 1_000_000),
      issuance: envInt('RIVICQ_ENTERPRISE_QUOTA_ISSUANCE', 500, 0, 1_000_000),
      challenge: envInt('RIVICQ_ENTERPRISE_QUOTA_CHALLENGE', 5000, 0, 1_000_000),
    },
  };
}

async function createD1Binding(): Promise<SqlDriver | null> {
  try {
    const mod = await import('@opennextjs/cloudflare');
    const context = await mod.getCloudflareContext({ async: true });
    const env = (context?.env ?? {}) as Record<string, unknown>;
    const binding = env['ENTERPRISE_DB'] as Parameters<typeof createD1Driver>[0] | undefined;
    if (!binding) return null;
    return createD1Driver(binding);
  } catch {
    return null;
  }
}

async function createDriver(): Promise<SqlDriver> {
  const requested = process.env.RIVICQ_ENTERPRISE_STORE?.trim().toLowerCase();
  const driverKind = requested === 'd1' ? 'd1' : requested === 'sqlite' ? 'sqlite' : process.env.NEXT_RUNTIME === 'edge' ? 'd1' : 'sqlite';

  if (driverKind === 'd1') {
    const driver = await createD1Binding();
    if (!driver) {
      throw new EnterpriseUnavailableError(
        'The enterprise D1 binding ENTERPRISE_DB is not available. Configure the D1 database before enabling enterprise routes.',
      );
    }
    try {
      await ensureSchema(driver);
    } catch {
      throw new EnterpriseUnavailableError(
        'The enterprise D1 schema could not be initialised. Confirm the ENTERPRISE_DB binding points at a writable D1 database.',
      );
    }
    return driver;
  }

  const configuredPath = process.env.RIVICQ_ENTERPRISE_DB_PATH?.trim();
  if (isProduction() && !configuredPath) {
    throw new EnterpriseUnavailableError(
      'Enterprise persistence is not configured. Set RIVICQ_ENTERPRISE_STORE=d1 with an ENTERPRISE_DB binding, or set RIVICQ_ENTERPRISE_DB_PATH for a self-hosted deployment.',
    );
  }
  const filePath = configuredPath || path.join(process.cwd(), '.data', 'enterprise.db');
  await mkdir(path.dirname(filePath), { recursive: true });
  try {
    return await createSqliteDriver(filePath);
  } catch (error) {
    throw new EnterpriseUnavailableError(
      `The enterprise SQLite store could not be opened (${error instanceof Error ? error.name : 'error'}). Use D1 on Workers.`,
    );
  }
}

export function getEnterprise(): Promise<EnterpriseBundle> {
  const requested = process.env.RIVICQ_ENTERPRISE_STORE?.trim().toLowerCase() ?? 'sqlite';
  const fingerprint = [
    requested,
    process.env.RIVICQ_ENTERPRISE_DB_PATH ?? '',
    process.env.RIVICQ_ENTERPRISE_SESSION_SECRET ?? '',
    process.env.RIVICQ_ENTERPRISE_MASTER_KEY ?? '',
    process.env.RIVICQ_ENTERPRISE_SIGNUP ?? '',
  ].join('|');
  if (globalStore.__rivicqEnterprise && globalStore.__rivicqEnterpriseFingerprint === fingerprint) {
    return globalStore.__rivicqEnterprise;
  }
  const promise = (async () => {
    const driver = await createDriver();
    const store = new EnterpriseStore(driver);
    const service = new EnterpriseService(store, { ...enterpriseConfig(), persistence: driver.kind });
    return { service, store, driver };
  })();
  globalStore.__rivicqEnterprise = promise;
  globalStore.__rivicqEnterpriseFingerprint = fingerprint;
  promise.catch(() => {
    if (globalStore.__rivicqEnterprise === promise) {
      globalStore.__rivicqEnterprise = undefined;
      globalStore.__rivicqEnterpriseFingerprint = undefined;
    }
  });
  return promise;
}

export async function resetEnterpriseForTests(): Promise<void> {
  const bundle = globalStore.__rivicqEnterprise;
  globalStore.__rivicqEnterprise = undefined;
  globalStore.__rivicqEnterpriseFingerprint = undefined;
  if (bundle) {
    try {
      const resolved = await bundle;
      await resolved.store.close();
    } catch {
      // ignore
    }
  }
}
