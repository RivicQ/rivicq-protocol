import { describe, expect, it } from 'vitest';
import {
  ARCIUM_SEAL_ALGORITHM,
  getDemoPassportIssuers,
  generateKeyPair,
  issuePrivacyPassport,
  presentPrivacyPassport,
} from '@rivicq/protocol-core';
import { preflightPassportPresentation } from './passport-preflight';

function build(level: 0 | 1 | 2 | 3, nonce = 'challenge-12345678') {
  const holder = generateKeyPair();
  const issuers = getDemoPassportIssuers().map((issuer) => ({ id: issuer.issuerId, privateKey: issuer.privateKey }));
  const issued = issuePrivacyPassport({
    level,
    holderPublicKey: holder.publicKey,
    attributes: [
      { name: 'country', value: 'DE' },
      { name: 'membershipTier', value: 'gold' },
      { name: 'age', value: '36' },
      { name: 'incomeK', value: '72' },
    ],
    predicateAttributes:
      level >= 2
        ? [
            { name: 'age', bits: 8 },
            { name: 'incomeK', bits: 8 },
          ]
        : [],
    issuers: level === 0 ? [] : issuers.slice(0, level === 3 ? 2 : 1),
    ...(level === 3
      ? {
          confidential: {
            algorithm: ARCIUM_SEAL_ALGORITHM,
            sessionId: 'session_1234567890abcdef',
            digest: 'a'.repeat(64),
          },
        }
      : {}),
  });
  const predicates =
    level < 2
      ? []
      : level === 3
        ? [
            { claim: 'age', operator: 'gte' as const, threshold: 18 },
            { claim: 'incomeK', operator: 'gte' as const, threshold: 50 },
          ]
        : [{ claim: 'age', operator: 'gte' as const, threshold: 18 }];
  const presentation = presentPrivacyPassport({
    passport: issued.passport,
    vault: issued.vault,
    holderPrivateKey: holder.privateKey,
    disclose: level === 0 ? [] : ['country'],
    predicates,
    nonce,
  });
  return { presentation, nonce };
}

describe('preflightPassportPresentation', () => {
  it('accepts a structurally sound level 2 presentation', () => {
    const { presentation, nonce } = build(2);
    const checks = preflightPassportPresentation({
      presentation,
      nonce,
      requiredLevel: 2,
      requiredPredicates: [{ claim: 'age', operator: 'gte', threshold: 18 }],
    });
    expect(checks.every((check) => check.status === 'pass')).toBe(true);
  });

  it('flags a replayed or swapped nonce', () => {
    const { presentation } = build(1);
    const checks = preflightPassportPresentation({ presentation, nonce: 'different-nonce-123', requiredLevel: 1 });
    expect(checks.find((check) => check.id === 'nonce')?.status).toBe('fail');
  });

  it('flags a level below the verifier requirement', () => {
    const { presentation, nonce } = build(1);
    const checks = preflightPassportPresentation({ presentation, nonce, requiredLevel: 2 });
    expect(checks.find((check) => check.id === 'policy')?.status).toBe('fail');
  });

  it('flags a missing required threshold statement', () => {
    const { presentation, nonce } = build(2);
    const checks = preflightPassportPresentation({
      presentation,
      nonce,
      requiredLevel: 2,
      requiredPredicates: [{ claim: 'age', operator: 'gte', threshold: 21 }],
    });
    expect(checks.find((check) => check.id === 'predicates')?.status).toBe('fail');
  });

  it('rejects a tampered envelope shape', () => {
    const { presentation, nonce } = build(1);
    const checks = preflightPassportPresentation({
      presentation: { ...presentation, algorithm: 'bogus' },
      nonce,
      requiredLevel: 1,
    });
    expect(checks.find((check) => check.id === 'envelope')?.status).toBe('fail');
  });

  it('requires a sealed reference at level 3', () => {
    const { presentation, nonce } = build(3);
    const withoutSealed = {
      ...presentation,
      passport: { ...presentation.passport, confidential: undefined },
    };
    const checks = preflightPassportPresentation({ presentation: withoutSealed, nonce, requiredLevel: 3 });
    expect(checks.find((check) => check.id === 'policy')?.status).toBe('fail');
  });
});
