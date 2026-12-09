import { poseidon } from './poseidon';
import { BN254_SCALAR_FIELD, fieldMod, fieldToHex, parseFieldHex } from './field';
import {
  G,
  Point,
  parsePointHex,
  parseScalarHex,
  mulPoint,
  pedersenH,
  pointToHex,
  randomScalar,
  scalarToHex,
} from './pedersen';
import { fail } from './errors';
import { bytesToBigInt, randomBytes } from './encoding';

export const PEDERSEN_ALGORITHM = 'pedersen-secp256k1';
export const POSEIDON_COMMITMENT_ALGORITHM = 'poseidon-bn254';
export const COMMITMENT_VERSION = 1;
export const MAX_COMMITMENT_VALUE = 2n ** 64n - 1n;

export interface PedersenCommitmentResult {
  algorithm: typeof PEDERSEN_ALGORITHM;
  version: typeof COMMITMENT_VERSION;
  commitment: string;
  blinding: string;
  curve: 'secp256k1';
  generatorH: 'rivicq-pedersen-H/v1';
  note: string;
}

export function createPedersenCommitment(
  valueInput: bigint | number,
  blindingInput?: string,
): PedersenCommitmentResult {
  const value = typeof valueInput === 'bigint' ? valueInput : BigInt(valueInput);
  if (value < 0n || value > MAX_COMMITMENT_VALUE) {
    fail('INVALID_INPUT', 'Pedersen commitment values must be integers between 0 and 2^64-1.');
  }
  const blinding = blindingInput === undefined
    ? scalarToHex(randomScalar())
    : scalarToHex(parseScalarHex(blindingInput, 'blinding', { allowZero: true }));
  const commitment = mulPoint(G, value).add(mulPoint(pedersenH(), parseScalarHex(blinding, 'blinding', { allowZero: true })));
  return {
    algorithm: PEDERSEN_ALGORITHM,
    version: COMMITMENT_VERSION,
    commitment: pointToHex(commitment),
    blinding,
    curve: 'secp256k1',
    generatorH: 'rivicq-pedersen-H/v1',
    note: 'Hiding and binding under the secp256k1 discrete-log assumption; the opening requires the value and blinding scalar.',
  };
}

export interface PedersenVerificationInput {
  commitment: string;
  value: bigint | number | string;
  blinding: string;
}

export function verifyPedersenCommitment(input: PedersenVerificationInput): { valid: boolean; reason?: string } {
  try {
    if (!input || typeof input !== 'object') throw new Error('Commitment opening is missing.');
    const commitment = parsePointHex(input.commitment, 'commitment');
    let value: bigint;
    if (typeof input.value === 'bigint') value = input.value;
    else if (typeof input.value === 'number' && Number.isSafeInteger(input.value)) value = BigInt(input.value);
    else if (typeof input.value === 'string' && /^[0-9]+$/.test(input.value)) value = BigInt(input.value);
    else throw new Error('Value must be a non-negative integer.');
    if (value < 0n || value > MAX_COMMITMENT_VALUE) throw new Error('Value is outside the supported range.');
    const blinding = parseScalarHex(input.blinding, 'blinding', { allowZero: true });
    const expected = mulPoint(G, value).add(mulPoint(pedersenH(), blinding));
    if (!expected.equals(commitment)) return { valid: false, reason: 'Commitment opening does not match.' };
    return { valid: true };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid commitment opening.' };
  }
}

export interface PoseidonCommitmentResult {
  algorithm: typeof POSEIDON_COMMITMENT_ALGORITHM;
  version: typeof COMMITMENT_VERSION;
  commitment: string;
  blinding: string;
  note: string;
}

export function createPoseidonCommitment(valueHex: string, blindingHex?: string): PoseidonCommitmentResult {
  const value = parseFieldHex(valueHex, 'value');
  const blinding = blindingHex === undefined
    ? fieldToHex(randomFieldScalar())
    : fieldToHex(parseFieldHex(blindingHex, 'blinding'));
  const commitment = poseidon([value, parseFieldHex(blinding, 'blinding')]);
  return {
    algorithm: POSEIDON_COMMITMENT_ALGORITHM,
    version: COMMITMENT_VERSION,
    commitment: fieldToHex(commitment),
    blinding,
    note: 'Poseidon commitment over BN254; hiding requires a uniformly random blinding value.',
  };
}

export function verifyPoseidonCommitment(input: {
  commitment: string;
  value: string;
  blinding: string;
}): { valid: boolean; reason?: string } {
  try {
    if (!input || typeof input !== 'object') throw new Error('Commitment opening is missing.');
    const commitment = parseFieldHex(input.commitment, 'commitment');
    const value = parseFieldHex(input.value, 'value');
    const blinding = parseFieldHex(input.blinding, 'blinding');
    const expected = poseidon([value, blinding]);
    if (expected !== commitment) return { valid: false, reason: 'Commitment opening does not match.' };
    return { valid: true };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid commitment opening.' };
  }
}

function randomFieldScalar(): bigint {
  const scalar = fieldMod(bytesToBigInt(randomBytes(32)));
  return scalar === 0n ? 1n : scalar;
}

export { Point, pedersenH, BN254_SCALAR_FIELD };
