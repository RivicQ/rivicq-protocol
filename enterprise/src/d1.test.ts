import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { generateKeyPair, presentCredential } from '@rivicq/protocol-core';
import { describe, expect, it } from 'vitest';
import { EnterpriseService, EnterpriseStore, createD1Driver, ensureSchema, verifyStatusListToken, type D1Like } from './index';
import { TEST_CONFIG, actorFor, signupOwner } from './test-helpers';

class FakeD1Statement {
  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string,
    private readonly params: SQLInputValue[] = [],
  ) {}

  bind(...values: unknown[]): FakeD1Statement {
    return new FakeD1Statement(this.db, this.sql, values.map((value) => normalize(value)) as SQLInputValue[]);
  }

  async all<T = unknown>(): Promise<{ results?: T[] }> {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[] };
  }

  async first<T = unknown>(): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.params);
    return (row ?? null) as T | null;
  }

  async run(): Promise<{ success: boolean; meta: { changes: number } }> {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
}

function normalize(value: unknown): unknown {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === undefined) return null;
  return value;
}

function createFakeD1(): D1Like {
  const db = new DatabaseSync(':memory:');
  return {
    prepare(sql: string) {
      return new FakeD1Statement(db, sql);
    },
    async batch(statements: unknown[]) {
      const results: Array<{ success: boolean; meta?: { changes: number } }> = [];
      for (const statement of statements) {
        results.push(await (statement as FakeD1Statement).run());
      }
      return results;
    },
  };
}

describe('Cloudflare D1 adapter', () => {
  it('initialises the schema and runs the full issue/verify/revoke flow through the D1 API shape', async () => {
    const driver = createD1Driver(createFakeD1());
    await ensureSchema(driver);
    await ensureSchema(driver);
    const store = new EnterpriseStore(driver);
    const service = new EnterpriseService(store, TEST_CONFIG);
    const session = await signupOwner(service, 'd1-owner@example.com');
    const owner = await actorFor(service, session);
    const { issuer } = await service.registerIssuer(owner, { name: 'D1 Issuer' });
    const policy = await service.createPolicy(owner, {
      name: 'D1 policy',
      rules: { allowedIssuerIds: [issuer.id], allowedSchemas: ['age-eligibility'], requiredAttributes: ['age_over_18'], requireStatusList: true },
    });
    await service.publishPolicy(owner, policy.id);
    const verifier = await service.createVerifier(owner, { name: 'D1 portal', policyId: policy.id });
    const holder = generateKeyPair();
    const issued = await service.issueCredential(owner, {
      issuerId: issuer.id,
      holderPublicKey: holder.publicKey,
      schema: 'age-eligibility',
      attributes: [
        { name: 'age_over_18', value: 'true' },
        { name: 'date_of_birth', value: '1991-02-03' },
      ],
    });

    const challenge = await service.createChallenge(owner, { verifierId: verifier.id });
    const presentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['age_over_18'],
      nonce: challenge.nonce,
    });
    const accepted = await service.verifyPresentation(owner, { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation });
    expect(accepted.valid).toBe(true);
    expect(accepted.disclosed).toEqual(['age_over_18']);

    await expect(
      service.verifyPresentation(owner, { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation }),
    ).rejects.toMatchObject({ code: 'CHALLENGE_CONSUMED' });

    await service.revokeCredential(owner, issued.record.id);
    const revokedChallenge = await service.createChallenge(owner, { verifierId: verifier.id });
    const revokedPresentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['age_over_18'],
      nonce: revokedChallenge.nonce,
    });
    const revoked = await service.verifyPresentation(owner, {
      challengeId: revokedChallenge.challengeId,
      nonce: revokedChallenge.nonce,
      presentation: revokedPresentation,
    });
    expect(revoked.valid).toBe(false);
    expect(revoked.reason).toBe('credential_revoked');

    const audit = await service.listAudit(owner, 50);
    expect(audit.map((event) => event.action)).toEqual(
      expect.arrayContaining(['issuer.registered', 'verification.completed', 'verification.replay_rejected', 'credential.revoked']),
    );
    const statusList = await service.statusListToken(owner, issuer.id);
    const verifiedToken = verifyStatusListToken(statusList.token, statusList.publicKey);
    expect(verifiedToken.valid).toBe(true);
    expect(verifiedToken.payload?.typ).toBe('rivicq-status-list+jwt');
    expect(statusList.list.version).toBeGreaterThanOrEqual(1);
    await store.close();
  });
});
