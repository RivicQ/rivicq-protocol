import { fail } from './errors';
import { bigIntToBytes, bytesToBigInt, hexToBytes } from './encoding';

/** BN254 scalar field modulus (the field used by circom / snarkjs). */
export const BN254_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/** BN254 base field modulus, exposed for documentation completeness. */
export const BN254_BASE_FIELD =
  21888242871839275222246405745257275088696311157297823662689037894645226208583n;

export function mod(value: bigint, modulus: bigint): bigint {
  const result = value % modulus;
  return result >= 0n ? result : result + modulus;
}

export function fieldMod(value: bigint): bigint {
  return mod(value, BN254_SCALAR_FIELD);
}

export function isFieldElement(value: unknown): value is bigint {
  return typeof value === 'bigint' && value >= 0n && value < BN254_SCALAR_FIELD;
}

export function assertFieldElement(value: unknown, name = 'value'): bigint {
  if (!isFieldElement(value)) {
    fail('INVALID_FIELD_ELEMENT', `${name} must be an integer in the BN254 scalar field.`);
  }
  return value;
}

export function fieldFromBytes(bytes: Uint8Array): bigint {
  return mod(bytesToBigInt(bytes), BN254_SCALAR_FIELD);
}

export function fieldFromHex(value: string): bigint {
  return mod(bytesToBigInt(hexToBytes(value)), BN254_SCALAR_FIELD);
}

export function fieldToHex(value: bigint): string {
  return '0x' + Array.from(bigIntToBytes(fieldMod(value), 32), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function parseFieldHex(value: unknown, name = 'value'): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) {
    fail('INVALID_HEX', `${name} must be a hex field element (0x-prefixed, up to 32 bytes).`);
  }
  const parsed = bytesToBigInt(hexToBytes(value));
  if (parsed >= BN254_SCALAR_FIELD) {
    fail('INVALID_FIELD_ELEMENT', `${name} is not a canonical BN254 field element.`);
  }
  return parsed;
}

export function powMod(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n;
  let b = mod(base, modulus);
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus;
    e >>= 1n;
    b = (b * b) % modulus;
  }
  return result;
}
