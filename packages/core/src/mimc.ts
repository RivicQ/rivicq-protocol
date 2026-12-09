import { BN254_SCALAR_FIELD, fieldMod, powMod } from './field';
import { bytesToBigInt, sha256, utf8ToBytes } from './encoding';
import { fail } from './errors';

export const MIMC_ROUNDS = 91;

/**
 * Round constants are derived deterministically from SHA-256 with a RivicQ
 * domain tag. This construction is a MiMC-7-style permutation over BN254 and
 * is NOT byte-compatible with circomlib's MiMC7 constants. It is provided for
 * research / comparison only and is not used by any RivicQ proof.
 */
const ROUND_CONSTANTS: readonly bigint[] = Array.from({ length: MIMC_ROUNDS }, (_, index) => {
  const digest = sha256(utf8ToBytes(`rivicq-protocol/mimc7/v1/round-constant/${index}`));
  return bytesToBigInt(digest) % BN254_SCALAR_FIELD;
});

export interface Mimc7Result {
  digest: bigint;
  rounds: number;
  compatible: false;
  note: string;
}

export function mimc7(inputs: bigint[], key = 0n): Mimc7Result {
  if (inputs.length === 0) fail('INVALID_INPUT', 'MiMC requires at least one input.');
  for (const input of inputs) {
    if (typeof input !== 'bigint' || input < 0n || input >= BN254_SCALAR_FIELD) {
      fail('INVALID_FIELD_ELEMENT', 'MiMC inputs must be canonical BN254 field elements.');
    }
  }
  if (typeof key !== 'bigint' || key < 0n || key >= BN254_SCALAR_FIELD) {
    fail('INVALID_FIELD_ELEMENT', 'MiMC key must be a canonical BN254 field element.');
  }

  let state = 0n;
  for (const input of inputs) state = fieldMod(state + input);
  state = fieldMod(state + key);

  for (let round = 0; round < MIMC_ROUNDS; round++) {
    state = fieldMod(state + ROUND_CONSTANTS[round]! + key);
    state = powMod(state, 7n, BN254_SCALAR_FIELD);
  }
  state = fieldMod(state + key);

  return {
    digest: state,
    rounds: MIMC_ROUNDS,
    compatible: false,
    note: 'RivicQ MiMC-7-style permutation; not circomlib-compatible and not used in proofs.',
  };
}

export function mimc7Hex(inputs: bigint[], key = 0n): string {
  return '0x' + mimc7(inputs, key).digest.toString(16).padStart(64, '0');
}
