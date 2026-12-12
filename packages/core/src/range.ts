import {
  G,
  Point,
  SECP256K1_ORDER,
  modOrder,
  mulPoint,
  parsePointHex,
  parseScalarHex,
  pedersenH,
  pointToHex,
  randomScalar,
  scalarFromHash,
  scalarToHex,
} from './pedersen';
import { fail } from './errors';

export const RANGE_ALGORITHM = 'pedersen-or-range-proof-secp256k1';
export const RANGE_VERSION = 1;
export const MAX_RANGE_BITS = 16;

export interface BitProof {
  /** Commitment to the bit: b·G + r·H. */
  commitment: string;
  /** OR-proof branch commitments. */
  a0: string;
  a1: string;
  /** Challenge share for branch 0. */
  e0: string;
  /** Responses for both branches. */
  z0: string;
  z1: string;
}

export interface RangeProof {
  algorithm: typeof RANGE_ALGORITHM;
  version: typeof RANGE_VERSION;
  bits: number;
  context: string;
  /** Overall commitment C = Σ 2^i·C_i. */
  commitment: string;
  bitProofs: BitProof[];
  note: string;
}

export interface RangeProofInput {
  value: bigint | number | string;
  bits: number;
  context: string;
  /**
   * Optional overall blinding (hex scalar). When supplied, the proof commits to
   * value·G + blinding·H instead of a fresh random blinding. This lets a
   * commitment created earlier be proven in range without revealing its opening.
   */
  blinding?: string;
}

function parseValue(value: bigint | number | string): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) return BigInt(value);
  fail('INVALID_INPUT', 'Range value must be a non-negative integer.');
}

function validateBits(bits: unknown): number {
  if (typeof bits !== 'number' || !Number.isInteger(bits) || bits < 1 || bits > MAX_RANGE_BITS) {
    fail('INVALID_INPUT', `bits must be an integer between 1 and ${MAX_RANGE_BITS}.`);
  }
  return bits;
}

function validateContext(context: unknown): string {
  if (typeof context !== 'string' || new TextEncoder().encode(context).length > 512) {
    fail('INVALID_INPUT', 'context must be a string of at most 512 bytes.');
  }
  return context;
}

/**
 * Derive per-bit blindings whose weighted sum equals the requested overall
 * blinding. The bit 0 blinding is solved for; all other bits use fresh
 * randomness. A zero first blinding would make a zero-bit commitment the
 * identity point, so it is resampled.
 */
function deriveBitBlindings(bits: number, fixed: bigint | undefined): bigint[] {
  if (fixed === undefined) {
    return Array.from({ length: bits }, () => randomScalar());
  }
  for (let attempt = 0; attempt < 32; attempt++) {
    const blindings = new Array<bigint>(bits).fill(0n);
    let weighted = 0n;
    for (let index = 1; index < bits; index++) {
      const random = randomScalar();
      blindings[index] = random;
      weighted = modOrder(weighted + random * (1n << BigInt(index)));
    }
    const first = modOrder(fixed - weighted);
    if (first === 0n) continue;
    blindings[0] = first;
    return blindings;
  }
  fail('INVALID_INPUT', 'Unable to derive per-bit blindings for the supplied blinding.');
}

function branchChallenge(
  bits: number,
  context: string,
  bitIndex: number,
  commitment: string,
  bitCommitment: string,
  a0: string,
  a1: string,
): bigint {
  return scalarFromHash([
    'rivicq-protocol/range-proof/v1',
    'secp256k1',
    'pedersen-or',
    String(bits),
    context,
    String(bitIndex),
    commitment.toLowerCase(),
    bitCommitment.toLowerCase(),
    a0.toLowerCase(),
    a1.toLowerCase(),
  ]);
}

/**
 * Create a real zero-knowledge range proof that the Pedersen commitment
 * derived from the returned bit commitments opens to a value in [0, 2^bits).
 * The opening (value and per-bit blindings) is never returned.
 */
export function createRangeProof(input: RangeProofInput): RangeProof {
  const bits = validateBits(input.bits);
  const context = validateContext(input.context);
  const value = parseValue(input.value);
  if (value < 0n || value >= 1n << BigInt(bits)) {
    fail('INVALID_RANGE', `Value must be in [0, ${(1n << BigInt(bits)) - 1n}].`);
  }
  const fixedBlinding = input.blinding === undefined
    ? undefined
    : parseScalarHex(input.blinding, 'blinding', { allowZero: true });
  const bitBlindings = deriveBitBlindings(bits, fixedBlinding);

  const bitCommitments: InstanceType<typeof Point>[] = [];
  const bitWitnesses: bigint[] = [];
  const bitValues: number[] = [];

  for (let index = 0; index < bits; index++) {
    const bit = Number((value >> BigInt(index)) & 1n);
    const blinding = bitBlindings[index]!;
    bitValues.push(bit);
    bitWitnesses.push(blinding);
    bitCommitments.push(mulPoint(G, BigInt(bit)).add(mulPoint(pedersenH(), blinding)));
  }

  const overall = bitCommitments.reduce(
    (sum, commitment, index) => sum.add(mulPoint(commitment, 1n << BigInt(index))),
    Point.ZERO,
  );
  const overallHex = pointToHex(overall);

  const bitProofs: BitProof[] = bitCommitments.map((commitment, index) => {
    const bit = bitValues[index]!;
    const witness = bitWitnesses[index]!;
    const target0 = commitment;
    const target1 = commitment.subtract(G);

    const k = randomScalar();
    const realA = mulPoint(pedersenH(), k);
    const simE = randomScalar();
    const simZ = randomScalar();
    const simTarget = bit === 0 ? target1 : target0;
    const simA = mulPoint(pedersenH(), simZ).subtract(mulPoint(simTarget, simE));

    const a0 = bit === 0 ? realA : simA;
    const a1 = bit === 0 ? simA : realA;
    const a0Hex = pointToHex(a0);
    const a1Hex = pointToHex(a1);
    const commitmentHex = pointToHex(commitment);
    const e = branchChallenge(bits, context, index, overallHex, commitmentHex, a0Hex, a1Hex);
    const eReal = modOrder(e - simE);
    const zReal = modOrder(k + eReal * witness);
    const e0 = bit === 0 ? eReal : simE;
    const z0 = bit === 0 ? zReal : simZ;
    const z1 = bit === 1 ? zReal : simZ;

    return {
      commitment: commitmentHex,
      a0: a0Hex,
      a1: a1Hex,
      e0: scalarToHex(e0),
      z0: scalarToHex(z0),
      z1: scalarToHex(z1),
    };
  });

  return {
    algorithm: RANGE_ALGORITHM,
    version: RANGE_VERSION,
    bits,
    context,
    commitment: overallHex,
    bitProofs,
    note: 'Bit-decomposition OR proof. Proves the commitment opens to a value in range; it does not reveal the value or its opening.',
  };
}

export interface RangeVerificationResult {
  valid: boolean;
  reason?: string;
  bits?: number;
  commitment?: string;
}

/** Verify a range proof. Private witness data is never required. */
export function verifyRangeProof(input: unknown, expectedContext?: string): RangeVerificationResult {
  try {
    if (!input || typeof input !== 'object') throw new Error('Range proof must be an object.');
    const proof = input as Partial<RangeProof>;
    if (proof.algorithm !== RANGE_ALGORITHM) throw new Error('Unsupported range proof algorithm.');
    if (proof.version !== RANGE_VERSION) throw new Error('Unsupported range proof version.');
    const bits = validateBits(proof.bits);
    const context = validateContext(proof.context);
    if (expectedContext !== undefined && context !== expectedContext) {
      return { valid: false, reason: 'Proof context does not match the expected context.', bits, commitment: proof.commitment };
    }
    if (!Array.isArray(proof.bitProofs) || proof.bitProofs.length !== bits) {
      throw new Error('Proof must contain exactly `bits` bit proofs.');
    }
    const overall = parsePointHex(proof.commitment, 'commitment');
    const H = pedersenH();

    let recomputed = Point.ZERO;
    for (let index = 0; index < bits; index++) {
      const bitProof = proof.bitProofs[index] as Partial<BitProof> | undefined;
      if (!bitProof || typeof bitProof !== 'object') throw new Error(`Bit proof ${index} is missing.`);
      const commitment = parsePointHex(bitProof.commitment, `bitProofs[${index}].commitment`);
      const a0 = parsePointHex(bitProof.a0, `bitProofs[${index}].a0`);
      const a1 = parsePointHex(bitProof.a1, `bitProofs[${index}].a1`);
      const e0 = parseScalarHex(bitProof.e0, `bitProofs[${index}].e0`, { allowZero: true });
      const z0 = parseScalarHex(bitProof.z0, `bitProofs[${index}].z0`, { allowZero: true });
      const z1 = parseScalarHex(bitProof.z1, `bitProofs[${index}].z1`, { allowZero: true });
      const target0 = commitment;
      const target1 = commitment.subtract(G);
      const e = branchChallenge(
        bits,
        context,
        index,
        pointToHex(overall),
        pointToHex(commitment),
        pointToHex(a0),
        pointToHex(a1),
      );
      const e1 = modOrder(e - e0);
      if (e0 >= SECP256K1_ORDER || e1 >= SECP256K1_ORDER) throw new Error('Challenge shares are invalid.');
      const check0 = mulPoint(H, z0);
      const expected0 = a0.add(mulPoint(target0, e0));
      if (!check0.equals(expected0)) return { valid: false, reason: `Bit proof ${index} branch 0 is invalid.`, bits };
      const check1 = mulPoint(H, z1);
      const expected1 = a1.add(mulPoint(target1, e1));
      if (!check1.equals(expected1)) return { valid: false, reason: `Bit proof ${index} branch 1 is invalid.`, bits };
      recomputed = recomputed.add(mulPoint(commitment, 1n << BigInt(index)));
    }

    if (!recomputed.equals(overall)) {
      return { valid: false, reason: 'Bit commitments do not sum to the overall commitment.', bits };
    }
    return { valid: true, bits, commitment: pointToHex(overall) };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid range proof.' };
  }
}

export function rangeProofStatement(proof: RangeProof): { bits: number; commitment: string; context: string } {
  return { bits: proof.bits, commitment: proof.commitment, context: proof.context };
}
