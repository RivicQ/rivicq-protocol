import { generateKeyPair, presentCredential } from '@rivicq/protocol-core';
import { describe, expect, it } from 'vitest';
import { openValue } from './index';
import { TEST_CONFIG, actorFor, createHarness, signupOwner } from './test-helpers';
import type { Role } from './types';

async function seedAlpha() {
  const harness = await createHarness();
  const alphaSession = await signupOwner(harness.service, 'owner@alpha.example');
  const alpha = await actorFor(harness.service, alphaSession);
  const { issuer } = await harness.service.registerIssuer(alpha, { name: 'Alpha Issuer' });
  const policy = await harness.service.createPolicy(alpha, {
    name: 'Alpha policy',
    rules: { allowedIssuerIds: [issuer.id], requiredAttributes: ['over_18'], requireStatusList: true },
  });
  await harness.service.publishPolicy(alpha, policy.id);
  const verifier = await harness.service.createVerifier(alpha, { name: 'Alpha Verifier', policyId: policy.id });
  const holder = generateKeyPair();
  const issued = await harness.service.issueCredential(alpha, {
    issuerId: issuer.id,
    holderPublicKey: holder.publicKey,
    schema: 'eligibility',
    attributes: [{ name: 'over_18', value: 'true' }],
  });
  const challenge = await harness.service.createChallenge(alpha, { verifierId: verifier.id });
  return { harness, alpha, issuer, policy, verifier, holder, issued, challenge };
}

describe('tenant isolation', () => {
  it('prevents one organisation from reading or mutating another organisation’s resources', async () => {
    const seeded = await seedAlpha();
    const { harness } = seeded;
    try {
      const betaSession = await harness.service.signup(
        { orgName: 'Beta Trust', name: 'Bob', email: 'owner@beta.example', password: 'correct horse battery staple' },
        { ipHash: null, userAgentHash: null },
      );
      const beta = await actorFor(harness.service, betaSession);

      expect(await harness.service.listIssuers(beta)).toEqual([]);
      expect(await harness.service.listCredentials(beta)).toEqual([]);
      expect(await harness.service.listPolicies(beta)).toEqual([]);
      expect(await harness.service.listVerifiers(beta)).toEqual([]);
      const betaAudit = await harness.service.listAudit(beta, 50);
      expect(betaAudit.length).toBeGreaterThan(0);
      expect(betaAudit.every((event) => event.orgId === beta.orgId)).toBe(true);
      expect(await harness.service.overview(beta)).toMatchObject({ counts: { issuers: 0, credentials: 0 } });

      await expect(harness.service.disableIssuer(beta, seeded.issuer.id)).rejects.toMatchObject({ code: 'ISSUER_NOT_FOUND' });
      await expect(harness.service.rotateIssuerKey(beta, seeded.issuer.id)).rejects.toMatchObject({ code: 'ISSUER_NOT_FOUND' });
      await expect(harness.service.statusListToken(beta, seeded.issuer.id)).rejects.toMatchObject({ code: 'ISSUER_NOT_FOUND' });
      await expect(harness.service.revokeCredential(beta, seeded.issued.credential.id)).rejects.toMatchObject({
        code: 'CREDENTIAL_NOT_FOUND',
      });
      await expect(harness.service.updatePolicy(beta, seeded.policy.id, {})).rejects.toMatchObject({ code: 'POLICY_NOT_FOUND' });
      await expect(harness.service.updateVerifier(beta, seeded.verifier.id, { status: 'disabled' })).rejects.toMatchObject({
        code: 'VERIFIER_NOT_FOUND',
      });
      await expect(harness.service.publishPolicy(beta, seeded.policy.id)).rejects.toMatchObject({ code: 'POLICY_NOT_FOUND' });
      await expect(
        harness.service.verifyPresentation(beta, {
          challengeId: seeded.challenge.challengeId,
          nonce: seeded.challenge.nonce,
          presentation: {},
        }),
      ).rejects.toMatchObject({ code: 'CHALLENGE_NOT_FOUND' });

      const alphaCredential = await harness.store.credential(seeded.alpha.orgId, seeded.issued.credential.id);
      expect(alphaCredential?.status).toBe('active');
      const alphaIssuer = await harness.store.issuer(seeded.alpha.orgId, seeded.issuer.id);
      expect(alphaIssuer?.status).toBe('active');
    } finally {
      await harness.close();
    }
  });

  it('does not let an organisation attach its verifier to a foreign policy', async () => {
    const seeded = await seedAlpha();
    const { harness } = seeded;
    try {
      const betaSession = await harness.service.signup(
        { orgName: 'Beta Trust', name: 'Bob', email: 'owner@beta.example', password: 'correct horse battery staple' },
        { ipHash: null, userAgentHash: null },
      );
      const beta = await actorFor(harness.service, betaSession);
      await expect(harness.service.createVerifier(beta, { name: 'Stolen policy', policyId: seeded.policy.id })).rejects.toMatchObject({
        code: 'POLICY_NOT_FOUND',
      });
    } finally {
      await harness.close();
    }
  });
});

describe('role boundaries through the service', () => {
  async function inviteRole(
    harness: Awaited<ReturnType<typeof createHarness>>,
    owner: Awaited<ReturnType<typeof actorFor>>,
    role: Role,
  ) {
    const email = `${role}@example.com`;
    const invite = await harness.service.inviteMember(owner, { email, name: role, role });
    const accepted = await harness.service.acceptInvite(
      { token: invite.inviteToken, password: 'a long member password' },
      { ipHash: null, userAgentHash: null },
    );
    return actorFor(harness.service, accepted);
  }

  it('enforces least privilege for every non-owner role', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const auditor = await inviteRole(harness, owner, 'auditor');
      const developer = await inviteRole(harness, owner, 'developer');
      const issuerAdmin = await inviteRole(harness, owner, 'issuer_admin');
      const verifierAdmin = await inviteRole(harness, owner, 'verifier_admin');
      const securityAdmin = await inviteRole(harness, owner, 'security_admin');

      expect(await harness.service.listIssuers(auditor)).toEqual([]);
      await expect(harness.service.registerIssuer(auditor, { name: 'Auditor issuer' })).rejects.toMatchObject({ status: 403 });
      await expect(harness.service.createPolicy(auditor, { name: 'Auditor policy', rules: {} })).rejects.toMatchObject({ status: 403 });

      await expect(harness.service.registerIssuer(developer, { name: 'Dev issuer' })).rejects.toMatchObject({ status: 403 });
      await expect(harness.service.createChallenge(developer, {})).resolves.toMatchObject({ purpose: 'credential' });

      const issuer = await harness.service.registerIssuer(issuerAdmin, { name: 'Issuer admin issuer' });
      await expect(harness.service.createVerifier(issuerAdmin, { name: 'Not allowed' })).rejects.toMatchObject({ status: 403 });
      await expect(harness.service.createPolicy(issuerAdmin, { name: 'Not allowed', rules: {} })).rejects.toMatchObject({ status: 403 });

      const verifier = await harness.service.createVerifier(verifierAdmin, { name: 'Allowed verifier' });
      const policy = await harness.service.createPolicy(verifierAdmin, { name: 'Verifier policy', rules: {} });
      await expect(harness.service.publishPolicy(verifierAdmin, policy.id)).resolves.toMatchObject({ status: 'published' });
      await expect(harness.service.registerIssuer(verifierAdmin, { name: 'Not allowed' })).rejects.toMatchObject({ status: 403 });
      expect(verifier.id).toBeTruthy();

      await expect(harness.service.createApiKey(securityAdmin, { name: 'Sec key', role: 'developer' })).resolves.toHaveProperty('token');
      await expect(harness.service.registerIssuer(securityAdmin, { name: 'Not allowed' })).rejects.toMatchObject({ status: 403 });
      await expect(harness.service.setQuota(securityAdmin, 'verification', 10)).rejects.toMatchObject({ status: 403 });
      expect(issuer.issuer.id).toBeTruthy();
    } finally {
      await harness.close();
    }
  });

  it('blocks privilege escalation through invites and role changes', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const adminInvite = await harness.service.inviteMember(owner, { email: 'admin@example.com', name: 'Admin', role: 'admin' });
      const accepted = await harness.service.acceptInvite(
        { token: adminInvite.inviteToken, password: 'an admin password 123' },
        { ipHash: null, userAgentHash: null },
      );
      const admin = await actorFor(harness.service, accepted);
      await expect(harness.service.inviteMember(admin, { email: 'new-owner@example.com', name: 'Owner', role: 'owner' })).rejects.toMatchObject({
        code: 'ROLE_NOT_ASSIGNABLE',
      });
      const dev = await harness.service.inviteMember(owner, { email: 'dev@example.com', name: 'Dev', role: 'developer' });
      await expect(harness.service.updateMemberRole(admin, dev.user.id, 'owner')).rejects.toMatchObject({ code: 'ROLE_NOT_ASSIGNABLE' });
      await expect(harness.service.setMemberStatus(owner, owner.userId!, 'disabled')).rejects.toMatchObject({ code: 'SELF_DISABLE' });
      await expect(harness.service.updateMemberRole(owner, owner.userId!, 'admin')).rejects.toMatchObject({ code: 'LAST_OWNER' });
    } finally {
      await harness.close();
    }
  });

  it('keeps at least one active owner while allowing handover with a second owner', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service, 'first-owner@example.com');
      const owner = await actorFor(harness.service, session);
      const invite = await harness.service.inviteMember(owner, { email: 'second-owner@example.com', name: 'Second Owner', role: 'admin' });
      const accepted = await harness.service.acceptInvite(
        { token: invite.inviteToken, password: 'a second owner password' },
        { ipHash: null, userAgentHash: null },
      );
      await harness.service.updateMemberRole(owner, accepted.user.id, 'owner');
      const second = await actorFor(harness.service, accepted);
      await harness.service.updateMemberRole(second, owner.userId!, 'admin');
      await expect(harness.service.updateMemberRole(second, second.userId!, 'admin')).rejects.toMatchObject({ code: 'LAST_OWNER' });
      const members = await harness.service.listMembers(second);
      expect(members.filter((member) => member.role === 'owner' && member.status === 'active')).toHaveLength(1);
      const demoted = await actorFor(harness.service, session);
      expect(demoted.role).toBe('admin');
      await expect(harness.service.updateMemberRole(demoted, accepted.user.id, 'admin')).rejects.toMatchObject({ status: 403 });
    } finally {
      await harness.close();
    }
  });
});

describe('API key lifecycle and scope narrowing', () => {
  it('authenticates keys, narrows scopes and rejects revoked keys', async () => {
    const seeded = await seedAlpha();
    const { harness, alpha, issued, challenge, verifier } = seeded;
    try {
      const created = await harness.service.createApiKey(alpha, {
        name: 'Verifier service key',
        role: 'developer',
        scopes: ['verification.create'],
        projectId: null,
      });
      const keyActor = await harness.service.authenticateApiKey(created.token);
      expect(keyActor).not.toBeNull();
      expect(keyActor!.orgId).toBe(alpha.orgId);
      await expect(harness.service.listIssuers(keyActor!)).rejects.toMatchObject({ status: 403 });

      const holder = seeded.holder;
      const nextChallenge = await harness.service.createChallenge(keyActor!, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['over_18'],
        nonce: nextChallenge.nonce,
      });
      const verdict = await harness.service.verifyPresentation(keyActor!, {
        challengeId: nextChallenge.challengeId,
        nonce: nextChallenge.nonce,
        presentation,
      });
      expect(verdict.valid).toBe(true);
      expect(challenge.challengeId).not.toBe(nextChallenge.challengeId);

      await harness.service.revokeApiKey(alpha, created.key.id);
      expect(await harness.service.authenticateApiKey(created.token)).toBeNull();
    } finally {
      await harness.close();
    }
  });

  it('rejects malformed and tampered API keys', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const created = await harness.service.createApiKey(owner, { name: 'Key', role: 'developer' });
      const tampered = created.token.slice(0, -1) + (created.token.endsWith('a') ? 'b' : 'a');
      expect(await harness.service.authenticateApiKey(tampered)).toBeNull();
      expect(await harness.service.authenticateApiKey('rq_live_short')).toBeNull();
      expect(await harness.service.authenticateApiKey(null)).toBeNull();
      expect(await harness.service.authenticateApiKey(created.token)).not.toBeNull();
    } finally {
      await harness.close();
    }
  });
});

describe('authentication and sessions', () => {
  it('hashes passwords, signs session cookies and supports invite acceptance', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const user = await harness.store.user(session.user.id);
      expect(user).toBeTruthy();
      const secrets = await harness.store.userWithSecrets(session.user.id);
      expect(secrets?.passwordHash).not.toContain('correct horse');
      expect(secrets?.passwordHash).toMatch(/^[0-9a-f]{64}$/);
      expect(secrets?.passwordSalt).toMatch(/^[0-9a-f]{32}$/);

      expect(await harness.service.session(session.token.replace(/.$/, (c) => (c === '0' ? '1' : '0')))).toBeNull();
      expect(await harness.service.session(session.token)).not.toBeNull();

      const login = await harness.service.login(
        { email: 'owner@example.com', password: 'correct horse battery staple' },
        { ipHash: null, userAgentHash: null },
      );
      expect(login.token).not.toBe(session.token);
      await expect(
        harness.service.login({ email: 'owner@example.com', password: 'wrong password 123' }, { ipHash: null, userAgentHash: null }),
      ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });

      const owner = await actorFor(harness.service, session);
      const invite = await harness.service.inviteMember(owner, { email: 'auditor@example.com', name: 'Ada Auditor', role: 'auditor' });
      expect(invite.inviteToken.length).toBeGreaterThan(20);
      await expect(
        harness.service.acceptInvite({ token: invite.inviteToken, password: 'short' }, { ipHash: null, userAgentHash: null }),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
      const accepted = await harness.service.acceptInvite(
        { token: invite.inviteToken, password: 'a sufficiently long password' },
        { ipHash: null, userAgentHash: null },
      );
      expect(accepted.user.role).toBe('auditor');
      await expect(
        harness.service.acceptInvite({ token: invite.inviteToken, password: 'another long password' }, { ipHash: null, userAgentHash: null }),
      ).rejects.toMatchObject({ code: 'INVITE_INVALID' });

      await harness.service.logout(session.sessionId);
      expect(await harness.service.session(session.token)).toBeNull();
    } finally {
      await harness.close();
    }
  });

  it('refuses to open a session when the organisation is disabled', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      await harness.store.updateOrganization(session.organization.id, { status: 'disabled' });
      expect(await harness.service.session(session.token)).toBeNull();
    } finally {
      await harness.close();
    }
  });
});

describe('quotas', () => {
  it('rejects requests above the daily quota', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      await harness.service.setQuota(owner, 'challenge', 1);
      await harness.service.createChallenge(owner, {});
      await expect(harness.service.createChallenge(owner, {})).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED', status: 429 });
    } finally {
      await harness.close();
    }
  });
});

describe('privacy canaries', () => {
  it('never persists witness values, attribute values or issuer private keys', async () => {
    const harness = await createHarness();
    try {
      const session = await signupOwner(harness.service);
      const owner = await actorFor(harness.service, session);
      const { issuer } = await harness.service.registerIssuer(owner, { name: 'Canary Issuer' });
      const policy = await harness.service.createPolicy(owner, {
        name: 'Canary policy',
        rules: { allowedIssuerIds: [issuer.id], requiredAttributes: ['canary_claim'] },
      });
      await harness.service.publishPolicy(owner, policy.id);
      const verifier = await harness.service.createVerifier(owner, { name: 'Canary Verifier', policyId: policy.id });
      const canary = 'CANARY-4f1c9c2e-attribute-value';
      const holder = generateKeyPair();
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'canary-schema',
        attributes: [
          { name: 'canary_claim', value: canary },
          { name: 'unrelated_secret', value: 'CANARY-unrelated-private-value' },
        ],
      });
      const key = await harness.store.activeIssuerKey(owner.orgId, issuer.id);
      const sealed = await harness.store.issuerKeySecrets(key!.id);
      const privateKey = await openValue(sealed!, TEST_CONFIG.masterKey!, `${owner.orgId}:${issuer.id}:${key!.id}`);
      expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/);

      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['canary_claim'],
        nonce: challenge.nonce,
      });
      const verdict = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(verdict.valid).toBe(true);

      const tables = await harness.store.driver.all<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table'`);
      for (const table of tables) {
        const rows = await harness.store.driver.all(`SELECT * FROM ${table.name}`);
        const dump = JSON.stringify(rows);
        expect(dump, `table ${table.name}`).not.toContain('CANARY-');
        expect(dump, `table ${table.name}`).not.toContain(privateKey);
        expect(dump, `table ${table.name}`).not.toContain('correct horse battery staple');
      }

      const audit = await harness.store.listAudit(owner.orgId, 200);
      const auditJson = JSON.stringify(audit);
      expect(auditJson).not.toContain('CANARY-');
      const error = await harness.store.listCredentials(owner.orgId);
      expect(JSON.stringify(error)).not.toContain(canary);
    } finally {
      await harness.close();
    }
  });
});
