import {
  generateKeyPair,
  presentCredential,
  verifyCredentialPresentation,
} from '@rivicq/protocol-core';
import { describe, expect, it } from 'vitest';
import { EnterpriseError, verifyStatusListToken } from './index';
import { actorFor, createHarness, createServiceAt, signupOwner } from './test-helpers';
import type { TrustPolicyRules } from './types';

async function setupIssuer(service: Awaited<ReturnType<typeof createHarness>>['service'], owner: Awaited<ReturnType<typeof actorFor>>) {
  const registered = await service.registerIssuer(owner, { name: 'Acme Age Issuer' });
  return registered;
}

async function setupPolicy(
  service: Awaited<ReturnType<typeof createHarness>>['service'],
  owner: Awaited<ReturnType<typeof actorFor>>,
  issuerId: string,
  rules: TrustPolicyRules = {},
) {
  const policy = await service.createPolicy(owner, {
    name: 'Default eligibility policy',
    rules: {
      allowedIssuerIds: [issuerId],
      allowedSchemas: ['age-eligibility'],
      requiredAttributes: ['age_over_18'],
      requireStatusList: true,
      maxCredentialAgeDays: 30,
      ...rules,
    },
  });
  await service.publishPolicy(owner, policy.id);
  const verifier = await service.createVerifier(owner, { name: 'Hiring portal', policyId: policy.id });
  return { policy, verifier };
}

describe('issuer lifecycle and verification', () => {
  it('issues a credential that an independent verifier accepts with a session-bound nonce', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);

      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [
          { name: 'age_over_18', value: 'true' },
          { name: 'date_of_birth', value: '1990-01-01' },
        ],
      });
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const result = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(result.valid).toBe(true);
      expect(result.disclosed).toEqual(['age_over_18']);
      expect(JSON.stringify(result)).not.toContain('1990-01-01');
    } finally {
      await harness.close();
    }
  });

  it('keeps previously issued credentials verifiable after key rotation, but rejects new ones from disabled issuers', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer, key: originalKey } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [{ name: 'age_over_18', value: 'true' }],
      });
      expect(issued.credential.issuerPublicKey).toBe(originalKey.publicKey);

      const rotated = await harness.service.rotateIssuerKey(owner, issuer.id);
      expect(rotated.publicKey).not.toBe(originalKey.publicKey);
      const keys = await harness.service.listIssuers(owner);
      const statuses = keys[0]!.keys.map((key) => key.status).sort();
      expect(statuses).toEqual(['active', 'retired']);

      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const stillValid = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(stillValid.valid).toBe(true);

      await harness.service.disableIssuer(owner, issuer.id);
      const blockedChallenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const blockedPresentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: blockedChallenge.nonce,
      });
      const blocked = await harness.service.verifyPresentation(owner, {
        challengeId: blockedChallenge.challengeId,
        nonce: blockedChallenge.nonce,
        presentation: blockedPresentation,
      });
      expect(blocked.valid).toBe(false);
      expect(blocked.reason).toBe('issuer_disabled');
    } finally {
      await harness.close();
    }
  });

  it('rejects a tampered presentation and a mismatched nonce', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [{ name: 'age_over_18', value: 'true' }],
      });
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const tampered = { ...presentation, nonce: 'not-the-issued-nonce' };
      await expect(
        harness.service.verifyPresentation(owner, {
          challengeId: challenge.challengeId,
          nonce: 'not-the-issued-nonce',
          presentation: tampered,
        }),
      ).rejects.toMatchObject({ code: 'NONCE_MISMATCH', status: 409 });

      const secondChallenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const goodPresentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: secondChallenge.nonce,
      });
      const core = verifyCredentialPresentation(goodPresentation, { trustedIssuers: [issued.credential.issuerPublicKey] });
      expect(core.valid).toBe(true);
      const forged = { ...goodPresentation, disclosed: [] };
      const forgedResult = await harness.service.verifyPresentation(owner, {
        challengeId: secondChallenge.challengeId,
        nonce: secondChallenge.nonce,
        presentation: forged,
      });
      expect(forgedResult.valid).toBe(false);
    } finally {
      await harness.close();
    }
  });

  it('revokes a credential through the signed status list', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [{ name: 'age_over_18', value: 'true' }],
      });

      const token = await harness.service.statusListToken(owner, issuer.id);
      expect(verifyStatusListToken(token.token, token.publicKey).valid).toBe(true);
      const tampered = token.token.slice(0, -1) + (token.token.endsWith('a') ? 'b' : 'a');
      expect(verifyStatusListToken(tampered, token.publicKey).valid).toBe(false);

      await harness.service.revokeCredential(owner, issued.credential.id);
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const result = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('credential_revoked');

      const after = await harness.service.statusListToken(owner, issuer.id);
      expect(after.list.version).toBeGreaterThan(token.list.version);
    } finally {
      await harness.close();
    }
  });

  it('enforces the published policy attribute requirements', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id, {
        requiredAttributes: ['age_over_18', 'membership_active'],
      });
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [
          { name: 'age_over_18', value: 'true' },
          { name: 'membership_active', value: 'true' },
        ],
      });
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const result = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('missing_required_attributes');
    } finally {
      await harness.close();
    }
  });

  it('refuses issuer registration when the master key is not configured', async () => {
    const harness = await createHarness({ masterKey: null });
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      await expect(harness.service.registerIssuer(owner, { name: 'No KMS' })).rejects.toMatchObject({
        code: 'KMS_NOT_CONFIGURED',
      });
    } finally {
      await harness.close();
    }
  });
});

describe('single-use challenges', () => {
  it('rejects a replayed presentation', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [{ name: 'age_over_18', value: 'true' }],
      });
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const first = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(first.valid).toBe(true);
      await expect(
        harness.service.verifyPresentation(owner, {
          challengeId: challenge.challengeId,
          nonce: challenge.nonce,
          presentation,
        }),
      ).rejects.toMatchObject({ code: 'CHALLENGE_CONSUMED', status: 409 });
    } finally {
      await harness.close();
    }
  });

  it('allows exactly one winner when two replicas share the database', async () => {
    const harness = await createHarness();
    const second = await createServiceAt(harness.dir);
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await setupIssuer(harness.service, owner);
      const { verifier } = await setupPolicy(harness.service, owner, issuer.id);
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [{ name: 'age_over_18', value: 'true' }],
      });
      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const ownerB = await actorFor(second.service, session);
      const results = await Promise.allSettled([
        harness.service.verifyPresentation(owner, {
          challengeId: challenge.challengeId,
          nonce: challenge.nonce,
          presentation,
        }),
        second.service.verifyPresentation(ownerB, {
          challengeId: challenge.challengeId,
          nonce: challenge.nonce,
          presentation,
        }),
      ]);
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const rejected = results.filter((result) => result.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(EnterpriseError);
      expect((rejected[0] as PromiseRejectedResult).reason.code).toBe('CHALLENGE_CONSUMED');
    } finally {
      await second.close();
      await harness.close();
    }
  });

  it('rejects a challenge issued by another organisation', async () => {
    const harness = await createHarness();
    try {
      const alpha = await signupOwner(harness.service, 'alpha@example.com');
      const beta = await harness.service.signup(
        { orgName: 'Beta Trust', name: 'Bob', email: 'beta@example.com', password: 'correct horse battery staple' },
        { ipHash: null, userAgentHash: null },
      );
      const alphaActor = await actorFor(harness.service, alpha);
      const betaActor = await actorFor(harness.service, beta);
      const challenge = await harness.service.createChallenge(betaActor, {});
      await expect(
        harness.service.verifyPresentation(alphaActor, {
          challengeId: challenge.challengeId,
          nonce: challenge.nonce,
          presentation: {},
        }),
      ).rejects.toMatchObject({ code: 'CHALLENGE_NOT_FOUND' });
    } finally {
      await harness.close();
    }
  });
});
