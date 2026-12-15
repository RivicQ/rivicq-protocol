import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

export type ChallengePurpose = 'credential' | 'passport' | 'any';

interface StoredChallenge {
  nonce: string;
  expiresAt: number;
  purpose: ChallengePurpose;
}

export const CHALLENGE_TTL_SECONDS = 300;
const CHALLENGE_TTL_MS = CHALLENGE_TTL_SECONDS * 1000;
const MAX_CHALLENGES = 5000;

const challenges = new Map<string, StoredChallenge>();

function prune(now: number): void {
  for (const [id, record] of challenges) {
    if (record.expiresAt <= now) challenges.delete(id);
  }
  while (challenges.size >= MAX_CHALLENGES) {
    const oldest = challenges.keys().next().value;
    if (oldest === undefined) break;
    challenges.delete(oldest);
  }
}

export interface IssuedChallenge {
  challengeId: string;
  nonce: string;
  expiresAt: string;
  expiresInSeconds: number;
  purpose: ChallengePurpose;
}

/**
 * Issues a verifier nonce for a single credential or passport verification.
 * Records live in per-process memory only: stateless or multi-replica
 * deployments must treat the challenge as instance-affine or supply a shared
 * store at the platform layer.
 */
export function issueVerificationChallenge(purpose: ChallengePurpose = 'any', now = Date.now()): IssuedChallenge {
  prune(now);
  const challengeId = randomUUID();
  const nonce = randomBytes(24).toString('base64url');
  const expiresAt = now + CHALLENGE_TTL_MS;
  const boundedPurpose: ChallengePurpose = purpose === 'credential' || purpose === 'passport' ? purpose : 'any';
  challenges.set(challengeId, { nonce, expiresAt, purpose: boundedPurpose });
  return {
    challengeId,
    nonce,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds: CHALLENGE_TTL_SECONDS,
    purpose: boundedPurpose,
  };
}

export type ConsumeChallengeResult =
  | { ok: true }
  | { ok: false; reason: 'not_found' | 'expired' | 'purpose_mismatch' | 'nonce_mismatch' };

/**
 * Single-use verification challenge check. A found challenge is removed on the
 * first use attempt, including failed nonce comparisons, so a presentation
 * cannot be replayed against the same challenge.
 */
export function consumeVerificationChallenge(
  challengeId: string,
  nonce: string,
  purpose: Exclude<ChallengePurpose, 'any'>,
  now = Date.now(),
): ConsumeChallengeResult {
  const record = challenges.get(challengeId);
  if (!record) {
    prune(now);
    return { ok: false, reason: 'not_found' };
  }
  if (record.expiresAt <= now) {
    challenges.delete(challengeId);
    prune(now);
    return { ok: false, reason: 'expired' };
  }
  if (record.purpose !== 'any' && record.purpose !== purpose) {
    return { ok: false, reason: 'purpose_mismatch' };
  }
  challenges.delete(challengeId);
  const expected = Buffer.from(record.nonce, 'utf8');
  const presented = Buffer.from(nonce, 'utf8');
  if (expected.length !== presented.length || !timingSafeEqual(expected, presented)) {
    return { ok: false, reason: 'nonce_mismatch' };
  }
  return { ok: true };
}

export function __resetChallengesForTests(): void {
  challenges.clear();
}
