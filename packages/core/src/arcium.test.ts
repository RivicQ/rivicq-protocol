import { describe, it, expect } from 'vitest';
import {
  ARCIUM_PREDICATE_CONTEXT,
  combineConfidentialShares,
  createExecutionReceipt,
  generateEciesKeyPair,
  generateKeyPair,
  getDemoConfidentialEnclave,
  openConfidentialEnvelope,
  sealConfidentialPayload,
  splitConfidentialSecret,
  verifyConfidentialShare,
  verifyExecutionReceipt,
  verifySealedEnvelope,
} from './index';

async function sealedDemo(overrides: { now?: Date; context?: string } = {}) {
  const enclave = getDemoConfidentialEnclave();
  const sealed = await sealConfidentialPayload({
    payload: { operation: 'predicate', value: '36', threshold: '18', operator: 'gte' },
    recipientPublicKeyJwk: enclave.keyPair.publicKeyJwk,
    context: overrides.context ?? ARCIUM_PREDICATE_CONTEXT,
    purpose: 'test-predicate',
    ttlSeconds: 60,
    ...(overrides.now ? { now: overrides.now } : {}),
  });
  return { enclave, sealed };
}

describe('Arcium-style sealed envelopes', () => {
  it('seals, verifies and opens a confidential payload', async () => {
    const { enclave, sealed } = await sealedDemo();
    expect(sealed.policy.singleUse).toBe(true);
    expect(verifySealedEnvelope(sealed).valid).toBe(true);
    const opened = await openConfidentialEnvelope(sealed, enclave.keyPair.privateKeyJwk, {
      expectedContext: ARCIUM_PREDICATE_CONTEXT,
    });
    expect(JSON.parse(opened.text).value).toBe('36');
    expect(opened.digest).toBe(sealed.digest);
  });

  it('rejects tampered ciphertext, wrong context, expiry and wrong keys', async () => {
    const { enclave, sealed } = await sealedDemo();
    const tampered = {
      ...sealed,
      envelope: {
        ...sealed.envelope,
        ciphertext: sealed.envelope.ciphertext.slice(0, -4) + 'AAAA',
      },
    };
    expect(verifySealedEnvelope(tampered).valid).toBe(false);
    expect(verifySealedEnvelope(sealed, { expectedContext: 'other/context' }).valid).toBe(false);

    const other = await generateEciesKeyPair();
    await expect(openConfidentialEnvelope(sealed, other.privateKeyJwk)).rejects.toThrow(/decryption/i);

    const expired = await sealedDemo({ now: new Date(Date.now() - 10 * 60_000) });
    expect(verifySealedEnvelope(expired.sealed).valid).toBe(false);
  });

  it('enforces policy bounds on sealing', async () => {
    const enclave = getDemoConfidentialEnclave();
    await expect(
      sealConfidentialPayload({
        payload: 'x',
        recipientPublicKeyJwk: enclave.keyPair.publicKeyJwk,
        context: 'ctx',
        purpose: 'test',
        ttlSeconds: 999999,
      }),
    ).rejects.toThrow(/ttlSeconds/i);
    await expect(
      sealConfidentialPayload({
        payload: new Uint8Array(2048),
        recipientPublicKeyJwk: enclave.keyPair.publicKeyJwk,
        context: 'ctx',
        purpose: 'test',
        maxPlaintextBytes: 1024,
      }),
    ).rejects.toThrow(/limit/i);
  });
});

describe('Arcium-style execution receipts', () => {
  it('signs and verifies a receipt without exposing witness data', async () => {
    const enclave = getDemoConfidentialEnclave();
    const now = new Date();
    const receipt = createExecutionReceipt({
      signingPrivateKey: enclave.signingPrivateKey,
      sessionId: 'session_0123456789abcdef',
      envelopeDigest: 'a'.repeat(64),
      requestDigest: 'b'.repeat(64),
      operation: 'predicate',
      verdict: 'satisfied',
      result: { claim: 'age', operator: 'gte', threshold: '18', satisfied: true },
      enclaveId: enclave.enclaveId,
      startedAt: now.toISOString(),
      finishedAt: new Date(now.getTime() + 3).toISOString(),
    });
    const checked = verifyExecutionReceipt(receipt, { expectedSigner: enclave.signingPublicKey });
    expect(checked.valid).toBe(true);
    expect(checked.verdict).toBe('satisfied');

    const tampered = { ...receipt, verdict: 'not-satisfied' as const };
    expect(verifyExecutionReceipt(tampered, { expectedSigner: enclave.signingPublicKey }).valid).toBe(false);

    const other = generateKeyPair();
    expect(verifyExecutionReceipt(receipt, { expectedSigner: other.publicKey }).valid).toBe(false);
  });
});

describe('Arcium-style threshold secret sharing', () => {
  it('splits and recombines a secret with Feldman VSS commitments', () => {
    const secret = generateKeyPair().privateKey;
    const split = splitConfidentialSecret(secret, 3, 5);
    expect(split.threshold).toBe(3);
    expect(split.shares).toHaveLength(5);
    for (const share of split.shares) {
      expect(verifyConfidentialShare(share).valid).toBe(true);
    }
    const combined = combineConfidentialShares(split.shares.slice(0, 3));
    expect(combined.valid).toBe(true);
    expect(combined.secret).toBe(secret);
    expect(combineConfidentialShares(split.shares.slice(1, 5)).secret).toBe(secret);
  });

  it('rejects below-threshold, tampered and mixed shares', () => {
    const first = splitConfidentialSecret(generateKeyPair().privateKey, 3, 5);
    const second = splitConfidentialSecret(generateKeyPair().privateKey, 3, 5);
    expect(combineConfidentialShares(first.shares.slice(0, 2)).valid).toBe(false);

    const tampered = {
      ...first.shares[0]!,
      value: first.shares[1]!.value,
    };
    expect(verifyConfidentialShare(tampered).valid).toBe(false);

    const mixed = [first.shares[0]!, first.shares[1]!, second.shares[2]!];
    expect(combineConfidentialShares(mixed).valid).toBe(false);
  });
});
