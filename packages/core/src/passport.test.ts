import { describe, it, expect } from 'vitest';
import {
  ARCIUM_PREDICATE_CONTEXT,
  generateKeyPair,
  getDemoConfidentialEnclave,
  getDemoPassportIssuers,
  issuePrivacyPassport,
  presentPrivacyPassport,
  sealConfidentialPayload,
  verifyPrivacyPassportPresentation,
  PASSPORT_LEVEL_NAMES,
  PASSPORT_LEVEL_POLICIES,
  type PassportLevel,
  type PassportSealedClaimsReference,
} from './index';

const attributes = [
  { name: 'fullName', value: 'Ada Lovelace (demo)' },
  { name: 'country', value: 'DE' },
  { name: 'age', value: 36 },
  { name: 'incomeK', value: 72 },
];
const predicateAttributes = [
  { name: 'age', bits: 8 },
  { name: 'incomeK', bits: 8 },
];

async function confidentialReference(): Promise<PassportSealedClaimsReference> {
  const enclave = getDemoConfidentialEnclave();
  const sealed = await sealConfidentialPayload({
    payload: { claims: ['fullName', 'country', 'age', 'incomeK'], purpose: 'passport-demo' },
    recipientPublicKeyJwk: enclave.keyPair.publicKeyJwk,
    context: ARCIUM_PREDICATE_CONTEXT,
    purpose: 'passport-sealed-claims',
    ttlSeconds: 3600,
  });
  return {
    algorithm: sealed.algorithm,
    sessionId: sealed.policy.sessionId,
    digest: sealed.digest,
    envelope: sealed,
  };
}

async function issuePassport(level: PassportLevel, holderPublicKey: string) {
  const issuers = getDemoPassportIssuers();
  return issuePrivacyPassport({
    level,
    holderPublicKey,
    attributes,
    predicateAttributes: level >= 2 ? predicateAttributes : [],
    issuers:
      level === 0
        ? []
        : issuers.slice(0, level === 3 ? 2 : 1).map((issuer) => ({
            id: issuer.issuerId,
            privateKey: issuer.privateKey,
          })),
    ...(level === 3 ? { confidential: await confidentialReference() } : {}),
  });
}

describe('privacy passport levels', () => {
  it('issues and verifies a pseudonymous level 0 passport without issuers', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(0, holder.publicKey);
    expect(issued.passport.level).toBe(0);
    expect(issued.passport.attestations).toHaveLength(0);

    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['country'],
      nonce: 'nonce-12345678',
    });
    const result = verifyPrivacyPassportPresentation(presentation, {
      expectedNonce: 'nonce-12345678',
      trustedIssuers: getDemoPassportIssuers().map((issuer) => issuer.publicKey),
    });
    expect(result.valid).toBe(true);
    expect(result.level).toBe(0);
    expect(result.disclosed?.country).toBe('DE');
  });

  it('verifies a level 1 passport and rejects tampering and untrusted issuers', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(1, holder.publicKey);
    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['country', 'age'],
      nonce: 'nonce-abcdefgh',
    });
    const trustedIssuers = getDemoPassportIssuers().map((issuer) => issuer.publicKey);
    expect(verifyPrivacyPassportPresentation(presentation, { trustedIssuers }).valid).toBe(true);

    const tampered = {
      ...presentation,
      disclosed: presentation.disclosed.map((entry, index) =>
        index === 0 ? { ...entry, value: 'FR' } : entry,
      ),
    };
    expect(verifyPrivacyPassportPresentation(tampered, { trustedIssuers }).valid).toBe(false);
    expect(
      verifyPrivacyPassportPresentation(presentation, {
        trustedIssuers: [generateKeyPair().publicKey],
      }).valid,
    ).toBe(false);
    expect(
      verifyPrivacyPassportPresentation(presentation, {
        trustedIssuers,
        expectedNonce: 'different-nonce',
      }).valid,
    ).toBe(false);
  });

  it('verifies a level 2 passport with a bound predicate proof', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(2, holder.publicKey);
    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['country'],
      predicates: [{ claim: 'age', operator: 'gte', threshold: 18 }],
      nonce: 'nonce-level2-01',
    });
    const trustedIssuers = getDemoPassportIssuers().map((issuer) => issuer.publicKey);
    const result = verifyPrivacyPassportPresentation(presentation, {
      trustedIssuers,
      requiredLevel: 2,
      requiredPredicates: [{ claim: 'age', operator: 'gte', threshold: 18 }],
    });
    expect(result.valid).toBe(true);
    expect(result.levelName).toBe('Advanced');
    expect(result.predicates?.[0]?.satisfied).toBe(true);
    expect(presentation.disclosed.map((entry) => entry.name)).not.toContain('age');

    const tampered = {
      ...presentation,
      predicates: presentation.predicates.map((predicate) => ({
        ...predicate,
        threshold: '17',
      })),
    };
    expect(verifyPrivacyPassportPresentation(tampered, { trustedIssuers }).valid).toBe(false);

    expect(
      verifyPrivacyPassportPresentation(presentation, {
        trustedIssuers,
        requiredLevel: 3,
      }).valid,
    ).toBe(false);
  });

  it('verifies a level 3 passport with two issuers, two predicates and a sealed reference', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(3, holder.publicKey);
    expect(issued.passport.attestations).toHaveLength(2);
    expect(issued.passport.confidential?.digest).toMatch(/^[0-9a-f]{64}$/);

    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['country'],
      predicates: [
        { claim: 'age', operator: 'gte', threshold: 18 },
        { claim: 'incomeK', operator: 'gte', threshold: 50 },
      ],
      nonce: 'nonce-sovereign-1',
    });
    const result = verifyPrivacyPassportPresentation(presentation, {
      trustedIssuers: getDemoPassportIssuers().map((issuer) => issuer.publicKey),
      requiredLevel: 3,
    });
    expect(result.valid).toBe(true);
    expect(result.issuers).toHaveLength(2);
    expect(result.confidential?.envelopeVerified).toBe(true);

    const missingPredicate = {
      ...presentation,
      predicates: presentation.predicates.slice(0, 1),
    };
    expect(verifyPrivacyPassportPresentation(missingPredicate).valid).toBe(false);

    const brokenSeal = {
      ...presentation,
      passport: {
        ...presentation.passport,
        confidential: {
          ...presentation.passport.confidential!,
          digest: 'c'.repeat(64),
        },
      },
    };
    expect(verifyPrivacyPassportPresentation(brokenSeal).valid).toBe(false);
  });

  it('supports upper-bound predicates and rejects unsatisfied requests locally', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(2, holder.publicKey);
    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: [],
      predicates: [{ claim: 'incomeK', operator: 'lte', threshold: 100 }],
      nonce: 'nonce-upper-01',
    });
    expect(verifyPrivacyPassportPresentation(presentation).valid).toBe(true);
    expect(() =>
      presentPrivacyPassport({
        passport: issued.passport,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: [],
        predicates: [{ claim: 'incomeK', operator: 'gte', threshold: 100 }],
        nonce: 'nonce-upper-02',
      }),
    ).toThrow(/does not satisfy/i);
  });

  it('rejects expired passports and level policy violations', async () => {
    const holder = generateKeyPair();
    const issued = await issuePassport(1, holder.publicKey);
    const presentation = presentPrivacyPassport({
      passport: issued.passport,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['country'],
      nonce: 'nonce-expiry-1',
    });
    const future = new Date(Date.parse(issued.passport.expiresAt) + 1000);
    expect(verifyPrivacyPassportPresentation(presentation, { now: future }).valid).toBe(false);

    const confidential = await confidentialReference();
    expect(() =>
      issuePrivacyPassport({
        level: 3,
        holderPublicKey: holder.publicKey,
        attributes,
        predicateAttributes,
        issuers: getDemoPassportIssuers().slice(0, 1).map((issuer) => ({
          id: issuer.issuerId,
          privateKey: issuer.privateKey,
        })),
        confidential,
      }),
    ).toThrow(/at least 2 issuer attestations/i);

    expect(() =>
      issuePrivacyPassport({
        level: 3,
        holderPublicKey: holder.publicKey,
        attributes,
        predicateAttributes,
        issuers: getDemoPassportIssuers().map((issuer) => ({
          id: issuer.issuerId,
          privateKey: issuer.privateKey,
        })),
      }),
    ).toThrow(/sealed-claims/i);
  });
});

describe('passport level policy metadata', () => {
  it('exposes the four documented levels with increasing requirements', () => {
    expect(PASSPORT_LEVEL_NAMES[2]).toBe('Advanced');
    expect(PASSPORT_LEVEL_NAMES[3]).toBe('Sovereign');
    expect(PASSPORT_LEVEL_POLICIES[0].minAttestations).toBe(0);
    expect(PASSPORT_LEVEL_POLICIES[1].minAttestations).toBe(1);
    expect(PASSPORT_LEVEL_POLICIES[2].minPredicateProofs).toBe(1);
    expect(PASSPORT_LEVEL_POLICIES[3].minAttestations).toBe(2);
    expect(PASSPORT_LEVEL_POLICIES[3].minPredicateCommitments).toBe(2);
    expect(PASSPORT_LEVEL_POLICIES[3].confidentialRequired).toBe(true);
  });
});
