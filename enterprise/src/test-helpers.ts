import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  EnterpriseService,
  EnterpriseStore,
  createSqliteDriver,
  type EnterpriseConfig,
  type SessionResult,
} from './index';

export interface Harness {
  dir: string;
  store: EnterpriseStore;
  service: EnterpriseService;
  close: () => Promise<void>;
}

export const TEST_CONFIG: EnterpriseConfig = {
  sessionSecret: 'test-session-secret-0123456789abcdef',
  masterKey: 'test-master-key-0123456789abcdef',
  statusListBits: 1024,
  signupEnabled: true,
  defaultQuotas: { verification: 100, issuance: 100, challenge: 100 },
};

export async function createHarness(config: Partial<EnterpriseConfig> = {}): Promise<Harness> {
  const dir = await mkdtemp(path.join(tmpdir(), 'rivicq-ent-'));
  const driver = await createSqliteDriver(path.join(dir, 'enterprise.db'));
  const store = new EnterpriseStore(driver);
  const service = new EnterpriseService(store, { ...TEST_CONFIG, ...config });
  return {
    dir,
    store,
    service,
    close: async () => {
      await store.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export async function createServiceAt(dir: string, config: Partial<EnterpriseConfig> = {}): Promise<{ service: EnterpriseService; store: EnterpriseStore; close: () => Promise<void> }> {
  const driver = await createSqliteDriver(path.join(dir, 'enterprise.db'));
  const store = new EnterpriseStore(driver);
  const service = new EnterpriseService(store, { ...TEST_CONFIG, ...config });
  return { service, store, close: async () => store.close() };
}

export async function signupOwner(service: EnterpriseService, email = 'owner@example.com'): Promise<SessionResult> {
  return service.signup(
    { orgName: 'Acme Trust', name: 'Ada Owner', email, password: 'correct horse battery staple' },
    { ipHash: null, userAgentHash: null },
  );
}

export async function actorFor(service: EnterpriseService, session: SessionResult) {
  const context = await service.session(session.token);
  if (!context) throw new Error('Session not found.');
  return service.actorFromSession(context);
}

export function uuid(): string {
  return crypto.randomUUID();
}

export { afterEach, beforeEach, describe, expect, it };
