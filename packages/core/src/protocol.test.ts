import { describe, it, expect } from 'vitest';
import {
  createRangeProof,
  verifyRangeProof,
  createPedersenCommitment,
  generateEciesKeyPair,
  encryptEcies,
  decryptEcies,
  generateKeyPair,
  issueCredential,
  presentCredential,
  verifyCredentialPresentation,
  getDemoIssuer,
  bytesToUtf8,
} from './index';

describe('range proofs', () => {
  it('proves a value in range and rejects an out-of-range input', () => {
    const proof = createRangeProof({ value: 173n, bits: 8, context: 'age-check:v1' });
    expect(verifyRangeProof(proof, 'age-check:v1').valid).toBe(true);
    expect(() => createRangeProof({ value: 256n, bits: 8, context: 'age-check:v1' })).toThrow(/value must be in/i);
    expect(() => createRangeProof({ value: -1n, bits: 8, context: 'age-check:v1' })).toThrow();
  });

  it('rejects a modified commitment, bit commitment or context', () => {
    const proof = createRangeProof({ value: 42n, bits: 8, context: 'ctx' });
    expect(verifyRangeProof({ ...proof, commitment: proof.bitProofs[0]!.commitment }).valid).toBe(false);
    expect(verifyRangeProof({
      ...proof,
      bitProofs: proof.bitProofs.map((bit, index) =>
        index === 3 ? { ...bit, commitment: proof.bitProofs[4]!.commitment } : bit,
      ),
    }).valid).toBe(false);
    expect(verifyRangeProof(proof, 'different-context').valid).toBe(false);
  });

  it('rejects tampered challenges and responses', () => {
    const proof = createRangeProof({ value: 7n, bits: 4, context: 'c' });
    const tampered = {
      ...proof,
      bitProofs: proof.bitProofs.map((bit, index) =>
        index === 1 ? { ...bit, z0: '0x' + '0'.repeat(64) } : bit,
      ),
    };
    const result = verifyRangeProof(tampered);
    expect(result.valid).toBe(false);
  });

  it('rejects malformed proofs', () => {
    expect(verifyRangeProof({}).valid).toBe(false);
    expect(verifyRangeProof({ algorithm: 'x', version: 1 }).valid).toBe(false);
    const proof = createRangeProof({ value: 1n, bits: 2, context: '' });
    expect(verifyRangeProof({ ...proof, bits: 3 }).valid).toBe(false);
  });

  it('binds a range proof to a previously created commitment', () => {
    const blinding = '0x' + '11'.repeat(32);
    const commitment = createPedersenCommitment(42n, blinding).commitment;
    const proof = createRangeProof({ value: 42n, bits: 8, context: 'bound-range', blinding });
    expect(proof.commitment).toBe(commitment);
    expect(verifyRangeProof(proof, 'bound-range').valid).toBe(true);
  });
});

describe('ECIES', () => {
  it('round-trips plaintext and enforces aad', async () => {
    const keys = await generateEciesKeyPair();
    const envelope = await encryptEcies('confidential settlement payload', keys.publicKeyJwk, 'settlement-42');
    const plaintext = await decryptEcies(envelope, keys.privateKeyJwk);
    expect(bytesToUtf8(plaintext)).toBe('confidential settlement payload');

    const withAad = { ...envelope, aad: 'settlement-43' };
    await expect(decryptEcies(withAad, keys.privateKeyJwk)).rejects.toThrow(/decryption/i);
  });

  it('fails with the wrong recipient key and on tampering', async () => {
    const keys = await generateEciesKeyPair();
    const other = await generateEciesKeyPair();
    const envelope = await encryptEcies('secret', keys.publicKeyJwk);
    await expect(decryptEcies(envelope, other.privateKeyJwk)).rejects.toThrow(/decryption/i);
    const tampered = { ...envelope, ciphertext: envelope.ciphertext.slice(0, -4) + 'AAAA' };
    await expect(decryptEcies(tampered, keys.privateKeyJwk)).rejects.toThrow();
  });

  it('rejects malformed envelopes', async () => {
    const keys = await generateEciesKeyPair();
    await expect(decryptEcies({ version: 99 }, keys.privateKeyJwk)).rejects.toThrow(/version/i);
    await expect(decryptEcies({ version: 1, algorithm: 'nope' }, keys.privateKeyJwk)).rejects.toThrow(/algorithm/i);
  });
});

describe('credentials', () => {
  const issuer = getDemoIssuer();

  it('issues, selectively discloses, and verifies a credential', () => {
    const holder = generateKeyPair();
    const issued = issueCredential({
      issuerPrivateKey: issuer.privateKey,
      issuerId: issuer.issuerId,
      holderPublicKey: holder.publicKey,
      attributes: [
        { name: 'ageOver18', value: true },
        { name: 'country', value: 'DE' },
        { name: 'membershipTier', value: 'gold' },
      ],
      issuedAt: '2026-01-01T00:00:00.000Z',
    });
    const presentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['ageOver18'],
      nonce: 'nonce-12345678',
    });
    const result = verifyCredentialPresentation(presentation, { trustedIssuers: [issuer.publicKey] });
    expect(result.valid).toBe(true);
    expect(result.disclosed).toEqual({ ageOver18: 'true' });
    expect(result.disclosed?.country).toBeUndefined();
  });

  it('rejects a non-trusted issuer and tampered attributes', () => {
    const holder = generateKeyPair();
    const issued = issueCredential({
      issuerPrivateKey: issuer.privateKey,
      issuerId: issuer.issuerId,
      holderPublicKey: holder.publicKey,
      attributes: [{ name: 'ageOver18', value: true }],
    });
    const presentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['ageOver18'],
      nonce: 'nonce-12345678',
    });
    const otherIssuer = generateKeyPair();
    expect(verifyCredentialPresentation(presentation, { trustedIssuers: [otherIssuer.publicKey] }).valid).toBe(false);

    const tampered = {
      ...presentation,
      disclosed: presentation.disclosed.map((entry) => ({ ...entry, value: 'false' })),
    };
    expect(verifyCredentialPresentation(tampered, { trustedIssuers: [issuer.publicKey] }).valid).toBe(false);
  });

  it('rejects presentation by a different holder key and a replayed nonce change', () => {
    const holder = generateKeyPair();
    const attacker = generateKeyPair();
    const issued = issueCredential({
      issuerPrivateKey: issuer.privateKey,
      issuerId: issuer.issuerId,
      holderPublicKey: holder.publicKey,
      attributes: [{ name: 'role', value: 'auditor' }],
    });
    expect(() => presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: attacker.privateKey,
      disclose: ['role'],
      nonce: 'nonce-abcdefgh',
    })).toThrow(/holder/i);

    const presentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['role'],
      nonce: 'nonce-abcdefgh',
    });
    const modifiedNonce = { ...presentation, nonce: 'nonce-zzzzzzzz' };
    expect(verifyCredentialPresentation(modifiedNonce, { trustedIssuers: [issuer.publicKey] }).valid).toBe(false);
  });
});
