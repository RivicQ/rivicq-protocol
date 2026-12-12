import { p256 } from '@noble/curves/p256';
import { secp256k1 } from '@noble/curves/secp256k1';
import type { ECIESEnvelope, ECIESKeyPair } from './ecies';
import { encryptEcies, decryptEcies } from './ecies';
import {
  bigIntToBytes,
  bytesToBigInt,
  bytesToUtf8,
  canonicalJson,
  hexToBytes,
  sha256,
  sha256Hex,
  toBase64Url,
  utf8ToBytes,
} from './encoding';
import { fail } from './errors';
import { powMod } from './field';
import {
  G,
  Point,
  SECP256K1_ORDER,
  getPublicKeyHex,
  modOrder,
  mulPoint,
  parsePointHex,
  parsePrivateKeyHex,
  parseScalarHex,
  pointToHex,
  randomScalar,
  scalarFromHash,
  scalarToHex,
} from './pedersen';

export const ARCIUM_SEAL_ALGORITHM = 'rivicq-arcium-sealed-envelope-v1';
export const ARCIUM_SEAL_VERSION = 1;
export const ARCIUM_RECEIPT_ALGORITHM = 'rivicq-arcium-execution-receipt-v1';
export const ARCIUM_RECEIPT_VERSION = 1;
export const ARCIUM_SHARE_ALGORITHM = 'rivicq-arcium-shamir-vss-secp256k1';
export const ARCIUM_SHARE_VERSION = 1;
export const ARCIUM_POLICY_VERSION = 'rivicq-arcium-research-policy/v1';
export const ARCIUM_PREDICATE_CONTEXT = 'rivicq-protocol/confidential/predicate/v1';
export const MAX_SEALED_PLAINTEXT_BYTES = 64 * 1024;
export const MAX_SEAL_TTL_SECONDS = 3600;
export const MIN_SEAL_TTL_SECONDS = 5;
export const MAX_SECRET_SHARES = 16;

/**
 * These primitives model the confidentiality properties RivicQ expects from an
 * Arcium-style confidential-compute deployment. They are a local, auditable
 * research implementation. They are not the Arcium network, do not execute
 * on-chain programs and provide no hardware attestation.
 */
export const ARCIUM_RESEARCH_DISCLAIMER =
  'Research simulation of an encrypted-compute envelope and execution receipts. Not connected to the Arcium network; no MPC cluster, hardware enclave or third-party attestation is involved.';

export interface SealedEnvelopePolicy {
  sessionId: string;
  context: string;
  purpose: string;
  createdAt: string;
  expiresAt: string;
  singleUse: boolean;
  maxPlaintextBytes: number;
}

export interface SealedComputeEnvelope {
  version: typeof ARCIUM_SEAL_VERSION;
  algorithm: typeof ARCIUM_SEAL_ALGORITHM;
  policy: SealedEnvelopePolicy;
  envelope: ECIESEnvelope;
  /** SHA-256 over the canonical envelope and policy. */
  digest: string;
}

export interface SealConfidentialPayloadInput {
  payload: string | Uint8Array | Record<string, unknown>;
  recipientPublicKeyJwk: JsonWebKey;
  context: string;
  purpose: string;
  ttlSeconds?: number;
  sessionId?: string;
  maxPlaintextBytes?: number;
  singleUse?: boolean;
  now?: Date;
}

export interface OpenSealedEnvelopeOptions {
  expectedContext?: string;
  now?: Date;
  maxPlaintextBytes?: number;
}

export interface OpenedSealedEnvelope {
  payload: Uint8Array;
  text: string;
  policy: SealedEnvelopePolicy;
  digest: string;
}

export interface ExecutionReceiptBody {
  type: 'RivicQArciumExecutionReceipt';
  version: typeof ARCIUM_RECEIPT_VERSION;
  algorithm: typeof ARCIUM_RECEIPT_ALGORITHM;
  receiptId: string;
  sessionId: string;
  envelopeDigest: string;
  requestDigest: string;
  operation: string;
  verdict: 'satisfied' | 'not-satisfied' | 'failed';
  result: Record<string, unknown>;
  enclaveId: string;
  policyVersion: string;
  startedAt: string;
  finishedAt: string;
  signerPublicKey: string;
}

export interface ExecutionReceipt extends ExecutionReceiptBody {
  signature: string;
}

export interface CreateExecutionReceiptInput {
  signingPrivateKey: string;
  sessionId: string;
  envelopeDigest: string;
  requestDigest: string;
  operation: string;
  verdict: ExecutionReceiptBody['verdict'];
  result: Record<string, unknown>;
  enclaveId: string;
  startedAt: string;
  finishedAt: string;
  receiptId?: string;
  policyVersion?: string;
}

export interface ExecutionReceiptVerification {
  valid: boolean;
  reason?: string;
  receiptId?: string;
  sessionId?: string;
  verdict?: ExecutionReceiptBody['verdict'];
  enclaveId?: string;
  signerPublicKey?: string;
}

export interface ConfidentialShare {
  index: number;
  value: string;
  commitments: string[];
}

export interface SplitConfidentialSecretResult {
  algorithm: typeof ARCIUM_SHARE_ALGORITHM;
  version: typeof ARCIUM_SHARE_VERSION;
  threshold: number;
  shareCount: number;
  commitments: string[];
  shares: ConfidentialShare[];
  note: string;
}

export interface CombineConfidentialSharesResult {
  valid: boolean;
  reason?: string;
  secret?: string;
  threshold?: number;
  sharesUsed?: number;
}

export interface DemoConfidentialEnclave {
  keyPair: ECIESKeyPair;
  signingPrivateKey: string;
  signingPublicKey: string;
  enclaveId: string;
  mode: 'demo';
  warning: string;
}

const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function parseTimestamp(value: unknown, name: string): number {
  if (typeof value !== 'string') fail('INVALID_INPUT', `${name} must be an ISO timestamp.`);
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) fail('INVALID_INPUT', `${name} must be an ISO timestamp.`);
  return parsed;
}

function assertString(value: unknown, name: string, min: number, max: number): string {
  if (typeof value !== 'string' || value.length < min || value.length > max) {
    fail('INVALID_INPUT', `${name} must be a string between ${min} and ${max} characters.`);
  }
  return value;
}

function assertDigest(value: unknown, name: string): string {
  if (typeof value !== 'string' || !DIGEST_PATTERN.test(value)) {
    fail('INVALID_INPUT', `${name} must be a lowercase SHA-256 hex digest.`);
  }
  return value;
}

function envelopeAad(policy: SealedEnvelopePolicy): string {
  return canonicalJson({ version: ARCIUM_SEAL_VERSION, algorithm: ARCIUM_SEAL_ALGORITHM, policy });
}

function envelopeDigestOf(version: number, algorithm: string, policy: SealedEnvelopePolicy, envelope: ECIESEnvelope): string {
  return sha256Hex(canonicalJson({ version, algorithm, policy, envelope }));
}

function normalizePayload(payload: SealConfidentialPayloadInput['payload']): Uint8Array {
  if (typeof payload === 'string') return utf8ToBytes(payload);
  if (payload instanceof Uint8Array) return payload;
  if (payload && typeof payload === 'object') return utf8ToBytes(canonicalJson(payload));
  fail('INVALID_INPUT', 'Sealed payload must be a string, byte array or JSON object.');
}

function validatePolicy(policy: unknown, now: Date): SealedEnvelopePolicy {
  if (!policy || typeof policy !== 'object') fail('INVALID_INPUT', 'Sealed envelope policy is missing.');
  const candidate = policy as Partial<SealedEnvelopePolicy>;
  if (typeof candidate.sessionId !== 'string' || !SESSION_ID_PATTERN.test(candidate.sessionId)) {
    fail('INVALID_INPUT', 'sessionId must match ^[A-Za-z0-9_-]{16,128}$.');
  }
  const context = assertString(candidate.context, 'context', 1, 256);
  const purpose = assertString(candidate.purpose, 'purpose', 1, 128);
  const created = parseTimestamp(candidate.createdAt, 'createdAt');
  const expires = parseTimestamp(candidate.expiresAt, 'expiresAt');
  const ttlSeconds = (expires - created) / 1000;
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < MIN_SEAL_TTL_SECONDS || ttlSeconds > MAX_SEAL_TTL_SECONDS) {
    fail('INVALID_INPUT', `Envelope lifetime must be ${MIN_SEAL_TTL_SECONDS}–${MAX_SEAL_TTL_SECONDS} seconds.`);
  }
  if (created > now.getTime() + 60_000) fail('INVALID_INPUT', 'Envelope createdAt is in the future.');
  if (expires <= now.getTime()) fail('INVALID_INPUT', 'Sealed envelope has expired.');
  if (typeof candidate.singleUse !== 'boolean') fail('INVALID_INPUT', 'singleUse must be a boolean.');
  if (
    typeof candidate.maxPlaintextBytes !== 'number' ||
    !Number.isInteger(candidate.maxPlaintextBytes) ||
    candidate.maxPlaintextBytes < 1 ||
    candidate.maxPlaintextBytes > MAX_SEALED_PLAINTEXT_BYTES
  ) {
    fail('INVALID_INPUT', `maxPlaintextBytes must be an integer between 1 and ${MAX_SEALED_PLAINTEXT_BYTES}.`);
  }
  return {
    sessionId: candidate.sessionId,
    context,
    purpose,
    createdAt: new Date(created).toISOString(),
    expiresAt: new Date(expires).toISOString(),
    singleUse: candidate.singleUse,
    maxPlaintextBytes: candidate.maxPlaintextBytes,
  };
}

/** Encrypt a payload to an enclave key and bind it to a policy and context. */
export async function sealConfidentialPayload(input: SealConfidentialPayloadInput): Promise<SealedComputeEnvelope> {
  const now = input.now ?? new Date();
  const ttlSeconds = input.ttlSeconds ?? 300;
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < MIN_SEAL_TTL_SECONDS || ttlSeconds > MAX_SEAL_TTL_SECONDS) {
    fail('INVALID_INPUT', `ttlSeconds must be an integer between ${MIN_SEAL_TTL_SECONDS} and ${MAX_SEAL_TTL_SECONDS}.`);
  }
  const maxPlaintextBytes = input.maxPlaintextBytes ?? MAX_SEALED_PLAINTEXT_BYTES;
  const payload = normalizePayload(input.payload);
  if (payload.length === 0) fail('INVALID_INPUT', 'Sealed payload must not be empty.');
  if (payload.length > maxPlaintextBytes) {
    fail('INVALID_INPUT', `Sealed payload exceeds the ${maxPlaintextBytes}-byte limit.`);
  }
  const sessionId = input.sessionId ?? globalThis.crypto.randomUUID();
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    fail('INVALID_INPUT', 'sessionId must match ^[A-Za-z0-9_-]{16,128}$.');
  }
  const policy: SealedEnvelopePolicy = {
    sessionId,
    context: assertString(input.context, 'context', 1, 256),
    purpose: assertString(input.purpose, 'purpose', 1, 128),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
    singleUse: input.singleUse ?? true,
    maxPlaintextBytes,
  };
  const envelope = await encryptEcies(payload, input.recipientPublicKeyJwk, envelopeAad(policy));
  return {
    version: ARCIUM_SEAL_VERSION,
    algorithm: ARCIUM_SEAL_ALGORITHM,
    policy,
    envelope,
    digest: envelopeDigestOf(ARCIUM_SEAL_VERSION, ARCIUM_SEAL_ALGORITHM, policy, envelope),
  };
}

/** Validate and recompute the digest of a sealed envelope without decrypting it. */
export function verifySealedEnvelope(input: unknown, options: { now?: Date; expectedContext?: string } = {}): {
  valid: boolean;
  reason?: string;
  digest?: string;
  policy?: SealedEnvelopePolicy;
} {
  try {
    if (!input || typeof input !== 'object') throw new Error('Sealed envelope must be an object.');
    const candidate = input as Partial<SealedComputeEnvelope>;
    if (candidate.version !== ARCIUM_SEAL_VERSION) throw new Error('Unsupported sealed envelope version.');
    if (candidate.algorithm !== ARCIUM_SEAL_ALGORITHM) throw new Error('Unsupported sealed envelope algorithm.');
    const policy = validatePolicy(candidate.policy, options.now ?? new Date());
    if (options.expectedContext !== undefined && policy.context !== options.expectedContext) {
      throw new Error('Sealed envelope context does not match the expected context.');
    }
    if (!candidate.envelope || typeof candidate.envelope !== 'object') throw new Error('Sealed envelope payload is missing.');
    if (typeof candidate.envelope.aad !== 'string' || candidate.envelope.aad !== envelopeAad(policy)) {
      throw new Error('Sealed envelope AAD is not bound to its policy.');
    }
    const digest = envelopeDigestOf(candidate.version, candidate.algorithm, policy, candidate.envelope);
    if (typeof candidate.digest !== 'string' || candidate.digest !== digest) {
      throw new Error('Sealed envelope digest does not match its contents.');
    }
    return { valid: true, digest, policy };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid sealed envelope.' };
  }
}

/** Validate, open and return a sealed payload using the enclave private key. */
export async function openConfidentialEnvelope(
  input: unknown,
  recipientPrivateKeyJwk: JsonWebKey,
  options: OpenSealedEnvelopeOptions = {},
): Promise<OpenedSealedEnvelope> {
  const checked = verifySealedEnvelope(input, {
    ...(options.now ? { now: options.now } : {}),
    ...(options.expectedContext ? { expectedContext: options.expectedContext } : {}),
  });
  if (!checked.valid || !checked.digest || !checked.policy) {
    fail('INVALID_INPUT', checked.reason ?? 'Invalid sealed envelope.');
  }
  const envelope = (input as SealedComputeEnvelope).envelope;
  const payload = await decryptEcies(envelope, recipientPrivateKeyJwk);
  const limit = Math.min(
    checked.policy.maxPlaintextBytes,
    options.maxPlaintextBytes ?? MAX_SEALED_PLAINTEXT_BYTES,
  );
  if (payload.length > limit) fail('INVALID_INPUT', `Opened payload exceeds the ${limit}-byte policy limit.`);
  return {
    payload,
    text: bytesToUtf8(payload),
    policy: checked.policy,
    digest: checked.digest,
  };
}

function receiptPayload(receipt: ExecutionReceiptBody): string {
  return canonicalJson(receipt);
}

function signDigest(payload: string, privateKey: bigint): string {
  const digest = sha256(utf8ToBytes(payload));
  const signature = secp256k1.sign(digest, bigIntToBytes(privateKey, 32));
  return '0x' + signature.toCompactHex();
}

function verifySignature(payload: string, signature: string, publicKeyHex: string): boolean {
  try {
    if (typeof signature !== 'string' || !/^0x[0-9a-fA-F]{128}$/.test(signature)) return false;
    const digest = sha256(utf8ToBytes(payload));
    const parsed = secp256k1.Signature.fromCompact(hexToBytes(signature));
    const publicKey = parsePointHex(publicKeyHex, 'signerPublicKey');
    return secp256k1.verify(parsed.toCompactRawBytes(), digest, publicKey.toRawBytes(true));
  } catch {
    return false;
  }
}

export function createExecutionReceipt(input: CreateExecutionReceiptInput): ExecutionReceipt {
  const privateKey = parsePrivateKeyHex(input.signingPrivateKey);
  const signerPublicKey = getPublicKeyHex(privateKey);
  const started = parseTimestamp(input.startedAt, 'startedAt');
  const finished = parseTimestamp(input.finishedAt, 'finishedAt');
  if (finished < started) fail('INVALID_INPUT', 'finishedAt must not precede startedAt.');
  const body: ExecutionReceiptBody = {
    type: 'RivicQArciumExecutionReceipt',
    version: ARCIUM_RECEIPT_VERSION,
    algorithm: ARCIUM_RECEIPT_ALGORITHM,
    receiptId: input.receiptId ?? `rcpt_${globalThis.crypto.randomUUID().replace(/-/g, '')}`,
    sessionId: assertString(input.sessionId, 'sessionId', 1, 128),
    envelopeDigest: assertDigest(input.envelopeDigest, 'envelopeDigest'),
    requestDigest: assertDigest(input.requestDigest, 'requestDigest'),
    operation: assertString(input.operation, 'operation', 1, 128),
    verdict: input.verdict,
    result: input.result,
    enclaveId: assertString(input.enclaveId, 'enclaveId', 1, 128),
    policyVersion: input.policyVersion ?? ARCIUM_POLICY_VERSION,
    startedAt: new Date(started).toISOString(),
    finishedAt: new Date(finished).toISOString(),
    signerPublicKey,
  };
  if (!['satisfied', 'not-satisfied', 'failed'].includes(body.verdict)) {
    fail('INVALID_INPUT', 'Unsupported receipt verdict.');
  }
  let resultJson: string;
  try {
    resultJson = canonicalJson(body.result);
  } catch {
    fail('INVALID_INPUT', 'Receipt result must be JSON-serialisable.');
  }
  if (resultJson.length > 8 * 1024) fail('INVALID_INPUT', 'Receipt result is too large.');
  const signature = signDigest(receiptPayload(body), privateKey);
  return { ...body, signature };
}

export function verifyExecutionReceipt(
  input: unknown,
  options: { expectedSigner?: string } = {},
): ExecutionReceiptVerification {
  try {
    if (!input || typeof input !== 'object') throw new Error('Receipt must be an object.');
    const receipt = input as Partial<ExecutionReceipt>;
    if (receipt.type !== 'RivicQArciumExecutionReceipt') throw new Error('Unsupported receipt type.');
    if (receipt.version !== ARCIUM_RECEIPT_VERSION) throw new Error('Unsupported receipt version.');
    if (receipt.algorithm !== ARCIUM_RECEIPT_ALGORITHM) throw new Error('Unsupported receipt algorithm.');
    const signerPublicKey = parsePointHex(receipt.signerPublicKey, 'signerPublicKey');
    if (options.expectedSigner !== undefined && pointToHex(signerPublicKey) !== options.expectedSigner.toLowerCase()) {
      throw new Error('Receipt signer is not trusted by this verifier.');
    }
    const startedAt = assertString(receipt.startedAt, 'startedAt', 1, 64);
    const finishedAt = assertString(receipt.finishedAt, 'finishedAt', 1, 64);
    parseTimestamp(startedAt, 'startedAt');
    parseTimestamp(finishedAt, 'finishedAt');
    const body: ExecutionReceiptBody = {
      type: 'RivicQArciumExecutionReceipt',
      version: ARCIUM_RECEIPT_VERSION,
      algorithm: ARCIUM_RECEIPT_ALGORITHM,
      receiptId: assertString(receipt.receiptId, 'receiptId', 1, 128),
      sessionId: assertString(receipt.sessionId, 'sessionId', 1, 128),
      envelopeDigest: assertDigest(receipt.envelopeDigest, 'envelopeDigest'),
      requestDigest: assertDigest(receipt.requestDigest, 'requestDigest'),
      operation: assertString(receipt.operation, 'operation', 1, 128),
      verdict: receipt.verdict as ExecutionReceiptBody['verdict'],
      result: receipt.result as Record<string, unknown>,
      enclaveId: assertString(receipt.enclaveId, 'enclaveId', 1, 128),
      policyVersion: assertString(receipt.policyVersion, 'policyVersion', 1, 128),
      startedAt,
      finishedAt,
      signerPublicKey: pointToHex(signerPublicKey),
    };
    if (!['satisfied', 'not-satisfied', 'failed'].includes(body.verdict)) throw new Error('Unsupported receipt verdict.');
    if (!verifySignature(receiptPayload(body), receipt.signature as string, body.signerPublicKey)) {
      throw new Error('Receipt signature is invalid.');
    }
    return {
      valid: true,
      receiptId: body.receiptId,
      sessionId: body.sessionId,
      verdict: body.verdict,
      enclaveId: body.enclaveId,
      signerPublicKey: body.signerPublicKey,
    };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid execution receipt.' };
  }
}

function evaluatePolynomial(coefficients: bigint[], x: bigint): bigint {
  let result = 0n;
  for (let index = coefficients.length - 1; index >= 0; index--) {
    result = modOrder(result * x + coefficients[index]!);
  }
  return result;
}

function shareCommitmentPoints(share: ConfidentialShare): InstanceType<typeof Point>[] {
  return share.commitments.map((commitment, index) => parsePointHex(commitment, `commitments[${index}]`));
}

export function verifyConfidentialShare(share: unknown): { valid: boolean; reason?: string } {
  try {
    if (!share || typeof share !== 'object') throw new Error('Share must be an object.');
    const candidate = share as Partial<ConfidentialShare>;
    if (typeof candidate.index !== 'number' || !Number.isInteger(candidate.index) || candidate.index < 1 || candidate.index > MAX_SECRET_SHARES) {
      throw new Error(`Share index must be between 1 and ${MAX_SECRET_SHARES}.`);
    }
    if (!Array.isArray(candidate.commitments) || candidate.commitments.length < 2) {
      throw new Error('Share must carry at least two coefficient commitments.');
    }
    const value = parseScalarHex(candidate.value, 'share value', { allowZero: true });
    const commitments = shareCommitmentPoints(candidate as ConfidentialShare);
    let expected = mulPoint(G, value);
    let power = 1n;
    for (const commitment of commitments) {
      expected = expected.subtract(mulPoint(commitment, power));
      power = modOrder(power * BigInt(candidate.index));
    }
    if (!expected.equals(mulPoint(G, 0n))) {
      return { valid: false, reason: 'Share does not match the published commitments.' };
    }
    return { valid: true };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid share.' };
  }
}

/** Split a scalar secret with Feldman VSS over the secp256k1 group. */
export function splitConfidentialSecret(
  secretInput: string,
  thresholdInput = 2,
  shareCountInput = 5,
): SplitConfidentialSecretResult {
  const secret = parseScalarHex(secretInput, 'secret');
  if (!Number.isInteger(thresholdInput) || thresholdInput < 2 || thresholdInput > MAX_SECRET_SHARES) {
    fail('INVALID_INPUT', `threshold must be an integer between 2 and ${MAX_SECRET_SHARES}.`);
  }
  if (!Number.isInteger(shareCountInput) || shareCountInput < thresholdInput || shareCountInput > MAX_SECRET_SHARES) {
    fail('INVALID_INPUT', `shareCount must be between the threshold and ${MAX_SECRET_SHARES}.`);
  }
  const coefficients = [secret, ...Array.from({ length: thresholdInput - 1 }, () => randomScalar())];
  const commitments = coefficients.map((coefficient) => pointToHex(mulPoint(G, coefficient)));
  const shares: ConfidentialShare[] = [];
  for (let index = 1; index <= shareCountInput; index++) {
    shares.push({
      index,
      value: scalarToHex(evaluatePolynomial(coefficients, BigInt(index))),
      commitments: [...commitments],
    });
  }
  return {
    algorithm: ARCIUM_SHARE_ALGORITHM,
    version: ARCIUM_SHARE_VERSION,
    threshold: thresholdInput,
    shareCount: shareCountInput,
    commitments,
    shares,
    note: 'Feldman VSS over the secp256k1 scalar field. Shares are verification-capable; this is a local research primitive, not an Arcium MPC ceremony.',
  };
}

/** Reconstruct a split secret from at least `threshold` valid shares. */
export function combineConfidentialShares(shares: unknown): CombineConfidentialSharesResult {
  try {
    if (!Array.isArray(shares) || shares.length < 2 || shares.length > MAX_SECRET_SHARES) {
      throw new Error(`Provide between 2 and ${MAX_SECRET_SHARES} shares.`);
    }
    const parsed: Array<{ index: bigint; value: bigint }> = [];
    let commitmentsKey = '';
    for (const share of shares) {
      const checked = verifyConfidentialShare(share);
      if (!checked.valid) throw new Error(checked.reason ?? 'Invalid share.');
      const candidate = share as ConfidentialShare;
      const key = candidate.commitments.map((commitment) => commitment.toLowerCase()).join('|');
      if (commitmentsKey === '') commitmentsKey = key;
      if (key !== commitmentsKey) throw new Error('Shares do not come from the same split.');
      if (parsed.some((entry) => entry.index === BigInt(candidate.index))) {
        throw new Error('Share indices must be unique.');
      }
      parsed.push({
        index: BigInt(candidate.index),
        value: parseScalarHex(candidate.value, 'share value', { allowZero: true }),
      });
    }
    const threshold = (shares[0] as ConfidentialShare).commitments.length;
    if (parsed.length < threshold) throw new Error(`At least ${threshold} shares are required.`);
    const modulus = SECP256K1_ORDER;
    let secret = 0n;
    for (const current of parsed) {
      let numerator = 1n;
      let denominator = 1n;
      for (const other of parsed) {
        if (other.index === current.index) continue;
        numerator = (numerator * (modulus - other.index)) % modulus;
        denominator = (denominator * (current.index - other.index)) % modulus;
      }
      const inverse = powMod((denominator % modulus + modulus) % modulus, modulus - 2n, modulus);
      secret = (secret + current.value * numerator * inverse) % modulus;
    }
    return {
      valid: true,
      secret: scalarToHex(secret),
      threshold,
      sharesUsed: parsed.length,
    };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Unable to combine shares.' };
  }
}

/** Derive a stable P-256 ECIES keypair from a seed. Demo and test use only. */
export function deriveEciesKeyPairFromSeed(seed: string): ECIESKeyPair {
  if (typeof seed !== 'string' || seed.length === 0) fail('INVALID_INPUT', 'Seed must be a non-empty string.');
  const digest = sha256(utf8ToBytes(seed));
  let scalar = bytesToBigInt(digest) % p256.CURVE.n;
  if (scalar === 0n) scalar = 1n;
  const privateBytes = bigIntToBytes(scalar, 32);
  const publicBytes = p256.getPublicKey(privateBytes, false);
  const x = publicBytes.slice(1, 33);
  const y = publicBytes.slice(33, 65);
  return {
    publicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(x),
      y: toBase64Url(y),
      ext: true,
      key_ops: [],
    },
    privateKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(x),
      y: toBase64Url(y),
      d: toBase64Url(privateBytes),
      ext: true,
      key_ops: ['deriveBits'],
    },
  };
}

/**
 * Deterministic demo enclave. The ECDH private key and receipt signing key are
 * derived from public labels, so anyone can decrypt or sign in demo mode.
 */
export function getDemoConfidentialEnclave(): DemoConfidentialEnclave {
  const keyPair = deriveEciesKeyPairFromSeed('rivicq-protocol/demo-enclave/ecdh/v1');
  const signingPrivateKey = scalarToHex(scalarFromHash(['rivicq-protocol/demo-enclave/receipt-signing/v1']));
  const signingPublicKey = getPublicKeyHex(parsePrivateKeyHex(signingPrivateKey));
  const enclaveId =
    'enclave_' +
    sha256Hex(
      canonicalJson({
        x: keyPair.publicKeyJwk.x,
        y: keyPair.publicKeyJwk.y,
        signer: signingPublicKey,
      }),
    ).slice(0, 16);
  return {
    keyPair,
    signingPrivateKey,
    signingPublicKey,
    enclaveId,
    mode: 'demo',
    warning:
      'DEMO ENCLAVE KEYS — derived from public labels. Do not use for confidentiality. Configure RIVICQ_ENCLAVE_PRIVATE_JWK and RIVICQ_ENCLAVE_SIGNING_KEY for a private deployment.',
  };
}

export function randomEnvelopeSessionId(): string {
  return globalThis.crypto.randomUUID();
}

export function sha256DigestOf(value: string | Uint8Array): string {
  return sha256Hex(value);
}
