import { afterEach, describe, expect, it } from 'vitest';
import {
  CHALLENGE_TTL_SECONDS,
  __resetChallengesForTests,
  consumeVerificationChallenge,
  issueVerificationChallenge,
} from './challenges';

afterEach(() => __resetChallengesForTests());

describe('verification challenges', () => {
  it('issues a high-entropy nonce that can be consumed once', () => {
    const issued = issueVerificationChallenge();
    expect(issued.challengeId).toMatch(/^[0-9a-f-]{36}$/);
    expect(issued.nonce.length).toBeGreaterThanOrEqual(32);
    expect(issued.expiresInSeconds).toBe(CHALLENGE_TTL_SECONDS);
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'credential')).toEqual({ ok: true });
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'credential')).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });

  it('rejects a nonce mismatch and consumes the challenge to block repeated guesses', () => {
    const issued = issueVerificationChallenge('credential');
    expect(consumeVerificationChallenge(issued.challengeId, `${issued.nonce}-wrong`, 'credential')).toEqual({
      ok: false,
      reason: 'nonce_mismatch',
    });
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'credential')).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });

  it('rejects an expired challenge', () => {
    const now = 1_700_000_000_000;
    const issued = issueVerificationChallenge('passport', now);
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'passport', now + CHALLENGE_TTL_SECONDS * 1000 + 1)).toEqual({
      ok: false,
      reason: 'expired',
    });
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'passport', now + 1)).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });

  it('enforces purpose scoping without burning a challenge for another endpoint', () => {
    const issued = issueVerificationChallenge('credential');
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'passport')).toEqual({
      ok: false,
      reason: 'purpose_mismatch',
    });
    expect(consumeVerificationChallenge(issued.challengeId, issued.nonce, 'credential')).toEqual({ ok: true });
  });

  it('rejects unknown challenge identifiers', () => {
    expect(consumeVerificationChallenge('missing', 'some-nonce-value', 'credential')).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });
});
