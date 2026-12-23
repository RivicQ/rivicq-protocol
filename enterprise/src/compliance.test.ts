import { generateKeyPair, presentCredential } from '@rivicq/protocol-core';
import { describe, expect, it } from 'vitest';
import {
  COMPLIANCE_FRAMEWORK_IDS,
  ComplianceFrameworkError,
  evaluateCompliance,
  normalizeComplianceFrameworks,
  type ComplianceControlResult,
  type ComplianceReport,
  type ComplianceSnapshot,
} from './compliance';
import { actorFor, createHarness, signupOwner } from './test-helpers';

function baseSnapshot(overrides: Partial<ComplianceSnapshot> = {}): ComplianceSnapshot {
  return {
    organization: { id: 'org-1', name: 'Acme Trust', slug: 'acme-trust', plan: 'pilot' },
    generatedAt: '2026-12-23T12:00:00.000Z',
    statusListDefaultBits: 16384,
    persistence: 'sqlite',
    members: [{ role: 'owner', status: 'active' }],
    issuers: [],
    policies: [],
    verifiers: [],
    credentials: [],
    apiKeys: [],
    audit: { totalEvents: 1, byAction: { 'organization.created': { success: 1, denied: 0, failure: 0 } } },
    verificationOutcomes: [],
    ...overrides,
  };
}

function control(report: ComplianceReport, id: string): ComplianceControlResult {
  const found = report.controls.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Missing control ${id}`);
  return found;
}

describe('compliance evaluation', () => {
  it('reports accurate baseline statuses for a minimal organisation', () => {
    const report = evaluateCompliance(baseSnapshot());
    expect(report.assurance).toBe('self-assessment');
    expect(report.scope.frameworks).toEqual([...COMPLIANCE_FRAMEWORK_IDS]);
    expect(report.summary).toEqual({
      controls: 13,
      met: 5,
      partial: 0,
      notMet: 6,
      notApplicable: 2,
      overall: 'gaps_identified',
    });
    expect(control(report, 'GOV-01').status).toBe('met');
    expect(control(report, 'ACC-01').status).toBe('met');
    expect(control(report, 'ACC-02').status).toBe('not_met');
    expect(control(report, 'CRY-01').status).toBe('not_met');
    expect(control(report, 'CRY-02').status).toBe('not_applicable');
    expect(control(report, 'CRY-03').status).toBe('not_applicable');
    expect(control(report, 'PRV-01').status).toBe('met');
    expect(control(report, 'PRV-02').status).toBe('met');
    expect(control(report, 'PRV-03').status).toBe('not_met');
    expect(control(report, 'AUD-01').status).toBe('met');
    expect(control(report, 'AUD-02').status).toBe('not_met');
    expect(control(report, 'AST-01').status).toBe('not_met');
    expect(control(report, 'RES-01').status).toBe('not_met');
    expect(report.inventory).toMatchObject({ activeMembers: 1, activeOwners: 1, activeIssuers: 0, auditEvents: 1, persistence: 'sqlite' });
    expect(report.disclaimer).toMatch(/not an independent audit/i);
    expect(report.limitations.length).toBeGreaterThan(0);
    expect(report.frameworks).toHaveLength(6);
    expect(report.frameworks.every((framework) => framework.totals.controls > 0)).toBe(true);
  });

  it('flags owner continuity and access-key hygiene from actual records', () => {
    const report = evaluateCompliance(
      baseSnapshot({
        members: [
          { role: 'admin', status: 'active' },
          { role: 'developer', status: 'invited' },
        ],
        apiKeys: [
          { role: 'developer', scopes: ['org.read'], status: 'active', expiresAt: null },
          { role: 'developer', scopes: ['org.manage'], status: 'active', expiresAt: '2027-01-01T00:00:00.000Z' },
          { role: 'auditor', scopes: [], status: 'revoked', expiresAt: null },
        ],
      }),
    );
    expect(control(report, 'GOV-01')).toMatchObject({ status: 'not_met', evidence: { activeOwners: 0, activeMembers: 1 } });
    expect(control(report, 'GOV-01').gaps[0]).toMatch(/no active owner/i);
    expect(control(report, 'ACC-01')).toMatchObject({
      status: 'not_met',
      evidence: { activeApiKeys: 2, invalidApiKeys: 1, nonExpiringApiKeys: 1, scopedApiKeys: 2 },
    });
    expect(control(report, 'ACC-01').gaps).toHaveLength(2);
    expect(report.inventory.activeApiKeys).toBe(2);
  });

  it('marks API keys without expiry as partial but ignores revoked keys', () => {
    const report = evaluateCompliance(
      baseSnapshot({
        apiKeys: [
          { role: 'developer', scopes: ['org.read'], status: 'active', expiresAt: null },
          { role: 'auditor', scopes: ['audit.read'], status: 'active', expiresAt: '2027-01-01T00:00:00.000Z' },
          { role: 'owner', scopes: [], status: 'revoked', expiresAt: null },
        ],
      }),
    );
    expect(control(report, 'ACC-01')).toMatchObject({
      status: 'partial',
      evidence: { activeApiKeys: 2, expiringApiKeys: 1, nonExpiringApiKeys: 1, invalidApiKeys: 0 },
    });
    expect(control(report, 'ACC-01').gaps).toEqual([expect.stringMatching(/no expiry/i)]);

    const clean = evaluateCompliance(
      baseSnapshot({
        apiKeys: [{ role: 'developer', scopes: ['org.read'], status: 'active', expiresAt: '2027-01-01T00:00:00.000Z' }],
      }),
    );
    expect(control(clean, 'ACC-01').status).toBe('met');
    expect(control(clean, 'ACC-01').gaps).toEqual([]);
  });

  it('evaluates issuer key custody, lifecycle and algorithm posture', () => {
    const software = evaluateCompliance(
      baseSnapshot({
        issuers: [
          {
            status: 'active',
            kmsProvider: 'software',
            keys: [{ status: 'active', algorithm: 'secp256k1', managed: true }],
            hasStatusList: true,
            statusListBits: 16384,
          },
        ],
      }),
    );
    expect(control(software, 'CRY-01')).toMatchObject({
      status: 'not_met',
      evidence: { softwareManagedActiveKeys: 1, externalManagedActiveKeys: 0, masterKeyRotationTooling: false },
    });
    expect(control(software, 'CRY-02')).toMatchObject({
      status: 'met',
      evidence: { activeIssuers: 1, activeIssuerKeys: 1, issuersWithStatusList: 1, statusListBitsMin: 16384 },
    });
    expect(control(software, 'CRY-03')).toMatchObject({
      status: 'partial',
      evidence: { activeAlgorithms: 'secp256k1', postQuantumSignatures: false },
    });
    expect(software.inventory).toMatchObject({ activeIssuers: 1, activeIssuerKeys: 1 });

    const external = evaluateCompliance(
      baseSnapshot({
        issuers: [
          {
            status: 'active',
            kmsProvider: 'external-hsm',
            keys: [{ status: 'active', algorithm: 'secp256k1', managed: false }],
            hasStatusList: true,
            statusListBits: 16384,
          },
        ],
      }),
    );
    expect(control(external, 'CRY-01').status).toBe('met');

    const incomplete = evaluateCompliance(
      baseSnapshot({
        issuers: [
          {
            status: 'active',
            kmsProvider: 'software',
            keys: [{ status: 'disabled', algorithm: 'secp256k1', managed: true }],
            hasStatusList: false,
            statusListBits: null,
          },
        ],
      }),
    );
    expect(control(incomplete, 'CRY-02')).toMatchObject({ status: 'not_met' });
    expect(control(incomplete, 'CRY-02').gaps).toHaveLength(2);
    expect(control(incomplete, 'CRY-03').status).toBe('not_applicable');

    const disabledOnly = evaluateCompliance(
      baseSnapshot({
        issuers: [{ status: 'disabled', kmsProvider: 'software', keys: [], hasStatusList: false, statusListBits: null }],
      }),
    );
    expect(control(disabledOnly, 'CRY-02').status).toBe('not_applicable');
  });

  it('aggregates verification outcomes and replay rejections from audit records', () => {
    const report = evaluateCompliance(
      baseSnapshot({
        audit: {
          totalEvents: 9,
          byAction: {
            'organization.created': { success: 1, denied: 0, failure: 0 },
            'verification.completed': { success: 2, denied: 2, failure: 0 },
            'verification.replay_rejected': { success: 0, denied: 1, failure: 0 },
            'verification.nonce_mismatch': { success: 0, denied: 1, failure: 0 },
          },
        },
        verificationOutcomes: [
          { outcome: 'success', reason: 'ok', count: 2 },
          { outcome: 'denied', reason: 'credential_revoked', count: 1 },
          { outcome: 'failure', reason: 'presentation_missing', count: 1 },
        ],
      }),
    );
    expect(report.verification).toEqual({
      accepted: 2,
      rejected: 2,
      total: 4,
      rejectedByReason: { credential_revoked: 1, presentation_missing: 1 },
      replayRejected: 1,
      nonceMismatch: 1,
    });
    expect(control(report, 'PRV-01').evidence).toMatchObject({ acceptedVerifications: 2, rejectedVerifications: 2 });
    expect(control(report, 'AUD-01').evidence).toMatchObject({
      auditEvents: 9,
      distinctAuditActions: 4,
      replayRejected: 1,
      nonceMismatch: 1,
    });

    const noEvents = evaluateCompliance(baseSnapshot({ audit: { totalEvents: 0, byAction: {} } }));
    expect(control(noEvents, 'AUD-01')).toMatchObject({ status: 'not_met', evidence: { auditEvents: 0 } });
    expect(control(noEvents, 'AUD-01').gaps).toHaveLength(1);
  });

  it('filters controls by framework and rejects unknown framework ids', () => {
    const report = evaluateCompliance(baseSnapshot(), { frameworks: ['GDPR'] });
    expect(report.scope.frameworks).toEqual(['GDPR']);
    expect(report.frameworks).toHaveLength(1);
    expect(report.frameworks[0]).toMatchObject({ id: 'GDPR', totals: { controls: 5, met: 2, not_met: 3 } });
    expect(report.controls.map((entry) => entry.id)).toEqual(['ACC-02', 'CRY-01', 'PRV-01', 'PRV-02', 'PRV-03']);
    expect(report.controls.every((entry) => entry.frameworks.every((reference) => reference.framework === 'GDPR'))).toBe(true);
    expect(report.summary).toMatchObject({ controls: 5, met: 2, notMet: 3, partial: 0, notApplicable: 0, overall: 'gaps_identified' });

    expect(normalizeComplianceFrameworks(['gdpr', 'ISO27001', 'gdpr'])).toEqual(['GDPR', 'ISO-27001']);
    expect(normalizeComplianceFrameworks([])).toEqual([...COMPLIANCE_FRAMEWORK_IDS]);
    expect(() => normalizeComplianceFrameworks(['PCI-DSS'])).toThrow(ComplianceFrameworkError);
    try {
      normalizeComplianceFrameworks(['PCI-DSS']);
    } catch (error) {
      expect(error).toMatchObject({ code: 'UNKNOWN_FRAMEWORK', details: { framework: 'PCI-DSS' } });
    }
    expect(() => evaluateCompliance(baseSnapshot(), { frameworks: ['NOT-A-FRAMEWORK'] })).toThrow(/Unknown compliance framework/);
  });
});

describe('compliance report service integration', () => {
  it('derives the report from live organisation evidence without leaking personal attributes', async () => {
    const harness = await createHarness({ persistence: 'sqlite' });
    try {
      const ownerEmail = 'owner-compliance@example.com';
      const ownerSession = await signupOwner(harness.service, ownerEmail);
      const owner = await actorFor(harness.service, ownerSession);

      const { issuer } = await harness.service.registerIssuer(owner, { name: 'Compliance Issuer' });
      const policy = await harness.service.createPolicy(owner, {
        name: 'Compliance age policy',
        rules: { allowedIssuerIds: [issuer.id], requiredAttributes: ['over_18'], requireStatusList: true },
      });
      await harness.service.publishPolicy(owner, policy.id);
      const verifier = await harness.service.createVerifier(owner, { name: 'Compliance Verifier', policyId: policy.id });

      const holder = generateKeyPair();
      const dob = '1990-04-12';
      const issued = await harness.service.issueCredential(owner, {
        issuerId: issuer.id,
        holderPublicKey: holder.publicKey,
        schema: 'age-eligibility',
        attributes: [
          { name: 'over_18', value: 'true' },
          { name: 'date_of_birth', value: dob },
        ],
      });

      const challenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['over_18'],
        nonce: challenge.nonce,
      });
      const verdict = await harness.service.verifyPresentation(owner, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        presentation,
      });
      expect(verdict).toMatchObject({ valid: true, disclosed: ['over_18'] });

      await expect(
        harness.service.verifyPresentation(owner, { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation }),
      ).rejects.toMatchObject({ code: 'CHALLENGE_CONSUMED' });

      await harness.service.revokeCredential(owner, issued.record.id);
      const revokedChallenge = await harness.service.createChallenge(owner, { verifierId: verifier.id });
      const revokedPresentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['over_18'],
        nonce: revokedChallenge.nonce,
      });
      const revokedVerdict = await harness.service.verifyPresentation(owner, {
        challengeId: revokedChallenge.challengeId,
        nonce: revokedChallenge.nonce,
        presentation: revokedPresentation,
      });
      expect(revokedVerdict).toMatchObject({ valid: false, reason: 'credential_revoked' });

      const devInvite = await harness.service.inviteMember(owner, { email: 'dev-compliance@example.com', name: 'Dev', role: 'developer' });
      const devSession = await harness.service.acceptInvite(
        { token: devInvite.inviteToken, password: 'a long developer password' },
        { ipHash: null, userAgentHash: null },
      );
      await expect(harness.service.complianceReport(await actorFor(harness.service, devSession))).rejects.toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
      });

      const auditorInvite = await harness.service.inviteMember(owner, { email: 'auditor-compliance@example.com', name: 'Auditor', role: 'auditor' });
      const auditorSession = await harness.service.acceptInvite(
        { token: auditorInvite.inviteToken, password: 'a long auditor password' },
        { ipHash: null, userAgentHash: null },
      );
      const auditor = await actorFor(harness.service, auditorSession);

      const scopedKey = await harness.service.createApiKey(owner, {
        name: 'Compliance reader',
        role: 'auditor',
        scopes: ['audit.read'],
        expiresInDays: 30,
      });
      const scopedActor = await harness.service.authenticateApiKey(scopedKey.token);
      expect(scopedActor).not.toBeNull();

      const narrowKey = await harness.service.createApiKey(owner, {
        name: 'Org reader only',
        role: 'auditor',
        scopes: ['org.read'],
        expiresInDays: 30,
      });
      const narrowActor = await harness.service.authenticateApiKey(narrowKey.token);
      expect(narrowActor).not.toBeNull();
      await expect(harness.service.complianceReport(narrowActor!)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

      const report = await harness.service.complianceReport(auditor);
      expect(report.organization).toMatchObject({ id: owner.orgId, plan: 'pilot' });
      expect(report.scope.frameworks).toEqual([...COMPLIANCE_FRAMEWORK_IDS]);
      expect(report.inventory).toMatchObject({
        activeMembers: 3,
        activeOwners: 1,
        activeIssuers: 1,
        activeIssuerKeys: 1,
        publishedPolicies: 1,
        activeVerifiers: 1,
        activeCredentials: 0,
        revokedCredentials: 1,
        activeApiKeys: 2,
        persistence: 'sqlite',
      });
      expect(report.verification).toMatchObject({
        accepted: 1,
        rejected: 1,
        total: 2,
        rejectedByReason: { credential_revoked: 1 },
        replayRejected: 1,
        nonceMismatch: 0,
      });
      expect(control(report, 'GOV-01').status).toBe('met');
      expect(control(report, 'ACC-01').status).toBe('met');
      expect(control(report, 'CRY-01').status).toBe('not_met');
      expect(control(report, 'CRY-02').status).toBe('met');
      expect(control(report, 'CRY-03').status).toBe('partial');
      expect(control(report, 'PRV-01').status).toBe('met');
      expect(control(report, 'PRV-02').status).toBe('met');
      expect(control(report, 'PRV-03').status).toBe('not_met');
      expect(control(report, 'AUD-01').status).toBe('met');
      expect(control(report, 'AST-01').status).toBe('not_met');
      expect(control(report, 'RES-01').evidence.persistence).toBe('sqlite');
      expect(report.summary.overall).toBe('gaps_identified');

      const serialized = JSON.stringify(report);
      expect(serialized).not.toContain(ownerEmail);
      expect(serialized).not.toContain('dev-compliance@example.com');
      expect(serialized).not.toContain('auditor-compliance@example.com');
      expect(serialized).not.toContain(dob);
      expect(serialized).not.toContain('date_of_birth');
      expect(serialized).not.toContain(holder.publicKey);
      expect(control(report, 'PRV-02').evidence).toMatchObject({
        attributeVaultPersisted: false,
        holderPrivateKeysPersisted: false,
        credentialSchemaStoresAttributes: false,
      });
      expect(control(report, 'AUD-01').evidence.attributeValuesInAudit).toBe(false);

      const scopedReport = await harness.service.complianceReport(scopedActor!);
      expect(scopedReport.organization.id).toBe(report.organization.id);
      expect(scopedReport.generatedAt).toEqual(expect.any(String));
      expect(scopedReport.inventory).toEqual(report.inventory);
      expect(scopedReport.verification).toEqual(report.verification);

      const gdprOnly = await harness.service.complianceReport(auditor, { frameworks: ['GDPR'] });
      expect(gdprOnly.scope.frameworks).toEqual(['GDPR']);
      expect(gdprOnly.controls.map((entry) => entry.id)).toEqual(['ACC-02', 'CRY-01', 'PRV-01', 'PRV-02', 'PRV-03']);
      expect(gdprOnly.frameworks).toHaveLength(1);

      await expect(harness.service.complianceReport(auditor, { frameworks: ['PCI-DSS'] })).rejects.toMatchObject({
        status: 422,
        code: 'UNKNOWN_FRAMEWORK',
      });
    } finally {
      await harness.close();
    }
  });
});
