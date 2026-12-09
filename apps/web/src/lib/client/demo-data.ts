import { fieldMod, fieldToHex, sha256Hex } from '@rivicq/protocol-core';

/**
 * Derives a BN254 field element from a synthetic demo label. This is only for
 * playground datasets; production Merkle leaves should come from a well-defined
 * application encoding with domain separation.
 */
export function labelToLeaf(label: string): string {
  return fieldToHex(fieldMod(BigInt('0x' + sha256Hex(`rivicq-demo-leaf/v1|${label}`))));
}
