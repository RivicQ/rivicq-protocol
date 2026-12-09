import {
  G,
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
import { fail } from './errors';

export const KNOWLEDGE_ALGORITHM = 'schnorr-secp256k1-sha256';
export const KNOWLEDGE_VERSION = 1;

export interface KnowledgeProof {
  algorithm: typeof KNOWLEDGE_ALGORITHM;
  version: typeof KNOWLEDGE_VERSION;
  /** Compressed public key the proof is bound to. */
  publicKey: string;
  /** Message the proof is bound to. */
  message: string;
  /** Nonce point R = k·G. */
  commitment: string;
  /** Response s = k + e·x mod n. */
  response: string;
  /** Fiat–Shamir challenge for inspection; verifiers always recompute it. */
  challenge: string;
}

export interface KnowledgeStatement {
  publicKey: string;
  message: string;
}

const MAX_MESSAGE_BYTES = 1024;

function assertMessage(message: unknown): string {
  if (typeof message !== 'string' || message.length === 0) {
    fail('INVALID_INPUT', 'Message must be a non-empty string.');
  }
  if (new TextEncoder().encode(message).length > MAX_MESSAGE_BYTES) {
    fail('INVALID_INPUT', `Message must be at most ${MAX_MESSAGE_BYTES} bytes.`);
  }
  return message;
}

export function knowledgeChallenge(publicKey: string, commitment: string, message: string): bigint {
  return scalarFromHash([
    'rivicq-protocol/knowledge-proof/v1',
    'secp256k1',
    publicKey.toLowerCase(),
    commitment.toLowerCase(),
    message,
  ]);
}

/** Prove knowledge of the private key behind `privateKey` for a message. */
export function createKnowledgeProof(privateKeyInput: string | bigint, messageInput: string): KnowledgeProof {
  const privateKey = typeof privateKeyInput === 'bigint'
    ? parsePrivateKeyHex(scalarToHex(privateKeyInput))
    : parsePrivateKeyHex(privateKeyInput);
  const message = assertMessage(messageInput);
  const publicKey = getPublicKeyHex(privateKey);
  const k = randomScalar();
  const commitment = pointToHex(mulPoint(G, k));
  const challenge = knowledgeChallenge(publicKey, commitment, message);
  const response = modOrder(k + challenge * privateKey);
  if (response === 0n) return createKnowledgeProof(privateKey, message);
  return {
    algorithm: KNOWLEDGE_ALGORITHM,
    version: KNOWLEDGE_VERSION,
    publicKey,
    message,
    commitment,
    response: scalarToHex(response),
    challenge: scalarToHex(challenge),
  };
}

export interface KnowledgeVerificationResult {
  valid: boolean;
  reason?: string;
  publicKey?: string;
  challenge?: string;
}

/** Verify a non-interactive Schnorr proof of knowledge. */
export function verifyKnowledgeProof(
  statementInput: { publicKey: unknown; message: unknown },
  proofInput: unknown,
): KnowledgeVerificationResult {
  try {
    if (!proofInput || typeof proofInput !== 'object') throw new Error('Proof must be an object.');
    const proof = proofInput as Partial<KnowledgeProof>;
    if (proof.algorithm !== KNOWLEDGE_ALGORITHM) throw new Error('Unsupported proof algorithm.');
    if (proof.version !== KNOWLEDGE_VERSION) throw new Error('Unsupported proof version.');
    const publicKey = parsePointHex(statementInput.publicKey, 'publicKey');
    const message = assertMessage(statementInput.message);
    if (typeof proof.publicKey !== 'string' || proof.publicKey.toLowerCase() !== pointToHex(publicKey)) {
      throw new Error('Proof public key does not match the statement.');
    }
    if (proof.message !== message) throw new Error('Proof message does not match the statement.');
    const commitment = parsePointHex(proof.commitment, 'commitment');
    const response = parseScalarHex(proof.response, 'response', { allowZero: true });
    const challenge = knowledgeChallenge(pointToHex(publicKey), pointToHex(commitment), message);
    if (typeof proof.challenge === 'string') {
      const embedded = parseScalarHex(proof.challenge, 'challenge', { allowZero: true });
      if (embedded !== challenge) throw new Error('Embedded challenge does not match the recomputed challenge.');
    }
    const expected = commitment.add(mulPoint(publicKey, challenge));
    const actual = mulPoint(G, response);
    if (!actual.equals(expected)) return { valid: false, reason: 'Schnorr equation does not hold.' };
    return { valid: true, publicKey: pointToHex(publicKey), challenge: scalarToHex(challenge) };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid knowledge proof.' };
  }
}

export function knowledgeStatementFromProof(proof: KnowledgeProof): KnowledgeStatement {
  return { publicKey: proof.publicKey, message: proof.message };
}
