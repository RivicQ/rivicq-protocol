import { poseidon1, poseidon2, poseidon3, poseidon4 } from 'poseidon-lite';
import { BN254_SCALAR_FIELD, fieldMod, parseFieldHex, fieldToHex } from './field';
import { fail } from './errors';

/**
 * Poseidon over the BN254 scalar field using the circomlib-compatible
 * constants shipped by poseidon-lite. Only fixed input arities are exposed so
 * that every hash is domain separated by construction at the call site.
 */
export function poseidon(inputs: bigint[]): bigint {
  for (const input of inputs) {
    if (typeof input !== 'bigint' || input < 0n || input >= BN254_SCALAR_FIELD) {
      fail('INVALID_FIELD_ELEMENT', 'Poseidon inputs must be canonical BN254 field elements.');
    }
  }
  switch (inputs.length) {
    case 1:
      return poseidon1(inputs);
    case 2:
      return poseidon2(inputs);
    case 3:
      return poseidon3(inputs);
    case 4:
      return poseidon4(inputs);
    default:
      fail('INVALID_INPUT', 'Poseidon is exposed for 1–4 inputs only.');
  }
}

export function poseidonHex(inputs: bigint[]): string {
  return fieldToHex(poseidon(inputs));
}

export function parsePoseidonHex(value: unknown, name = 'hash'): bigint {
  return parseFieldHex(value, name);
}

export const POSEIDON_DOMAIN = {
  merkleLeaf: 0x5249564e4f4445n, // "RIVNODE" as a field tag
  commitment: 0x524956434f4dn, // "RIVCOM"
  attribute: 0x524956415454n, // "RIVATT"
} as const;

export function taggedHash(tag: bigint, inputs: bigint[]): bigint {
  return poseidon([fieldMod(tag), ...inputs]);
}
