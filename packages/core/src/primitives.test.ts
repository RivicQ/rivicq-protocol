import { describe, it, expect } from 'vitest';
import {
  PoseidonMerkleTree,
  verifyMerkleProof,
  createPedersenCommitment,
  verifyPedersenCommitment,
  createPoseidonCommitment,
  verifyPoseidonCommitment,
  createKnowledgeProof,
  verifyKnowledgeProof,
  generateKeyPair,
  fieldToHex,
  poseidon,
  mimc7,
} from './index';

describe('poseidon', () => {
  it('is deterministic and domain-separated by arity', () => {
    expect(poseidon([1n, 2n])).toBe(poseidon([1n, 2n]));
    expect(poseidon([1n, 2n])).not.toBe(poseidon([2n, 1n]));
  });

  it('rejects non-field inputs', () => {
    expect(() => poseidon([-1n])).toThrow(/field/i);
  });
});

describe('MiMC (RivicQ variant)', () => {
  it('is deterministic and flags non-compatibility', () => {
    const first = mimc7([1n, 2n]);
    const second = mimc7([1n, 2n]);
    expect(first.digest).toBe(second.digest);
    expect(first.compatible).toBe(false);
    expect(first.rounds).toBe(91);
  });
});

describe('PoseidonMerkleTree', () => {
  const leaves = [1n, 2n, 3n, 4n, 5n].map((value) => fieldToHex(value));

  it('builds a deterministic root and verifies every inclusion proof', () => {
    const tree = PoseidonMerkleTree.fromLeaves(leaves);
    expect(tree.root).toMatch(/^0x[0-9a-f]{64}$/);
    for (let index = 0; index < leaves.length; index++) {
      const proof = tree.getProof(index);
      expect(verifyMerkleProof(proof).valid).toBe(true);
    }
  });

  it('rejects a tampered leaf', () => {
    const tree = PoseidonMerkleTree.fromLeaves(leaves);
    const proof = tree.getProof(2);
    const tampered = { ...proof, leaf: fieldToHex(999n) };
    const result = verifyMerkleProof(tampered);
    expect(result.valid).toBe(false);
  });

  it('rejects a tampered sibling and wrong root', () => {
    const tree = PoseidonMerkleTree.fromLeaves(leaves);
    const proof = tree.getProof(1);
    expect(verifyMerkleProof({ ...proof, pathElements: [...proof.pathElements.slice(1), proof.pathElements[0]!] }).valid).toBe(false);
    expect(verifyMerkleProof({ ...proof, root: tree.snapshot().levels[0]![0]! }).valid).toBe(false);
  });

  it('rejects malformed paths and indices', () => {
    const tree = PoseidonMerkleTree.fromLeaves(leaves);
    const proof = tree.getProof(0);
    expect(verifyMerkleProof({ ...proof, pathIndices: [2, 0, 0] }).valid).toBe(false);
    expect(verifyMerkleProof({ ...proof, pathElements: proof.pathElements.slice(0, 2) }).valid).toBe(false);
    expect(verifyMerkleProof({ ...proof, index: 8 }).valid).toBe(false);
  });

  it('keeps proofs valid at non-minimum depths', () => {
    const tree = PoseidonMerkleTree.fromLeaves(leaves, { depth: 5 });
    const proof = tree.getProof(4);
    expect(proof.pathElements).toHaveLength(5);
    expect(verifyMerkleProof(proof).valid).toBe(true);
  });
});

describe('Pedersen commitments', () => {
  it('verifies a correct opening and rejects tampering', () => {
    const commitment = createPedersenCommitment(4200n);
    expect(verifyPedersenCommitment({
      commitment: commitment.commitment,
      value: 4200n,
      blinding: commitment.blinding,
    }).valid).toBe(true);
    expect(verifyPedersenCommitment({
      commitment: commitment.commitment,
      value: 4201n,
      blinding: commitment.blinding,
    }).valid).toBe(false);
    expect(verifyPedersenCommitment({
      commitment: commitment.commitment,
      value: 4200n,
      blinding: '0x01',
    }).valid).toBe(false);
  });

  it('hides the value without the blinding factor', () => {
    const first = createPedersenCommitment(1n);
    const second = createPedersenCommitment(1n);
    expect(first.commitment).not.toBe(second.commitment);
  });

  it('rejects malformed commitments', () => {
    expect(verifyPedersenCommitment({ commitment: '0xdeadbeef', value: 1, blinding: '0x01' }).valid).toBe(false);
  });
});

describe('Poseidon commitments', () => {
  it('verifies and rejects modified openings', () => {
    const value = fieldToHex(777n);
    const commitment = createPoseidonCommitment(value);
    expect(verifyPoseidonCommitment({ commitment: commitment.commitment, value, blinding: commitment.blinding }).valid).toBe(true);
    expect(verifyPoseidonCommitment({ commitment: commitment.commitment, value: fieldToHex(778n), blinding: commitment.blinding }).valid).toBe(false);
  });
});

describe('Schnorr proof of knowledge', () => {
  it('verifies a valid proof', () => {
    const keys = generateKeyPair();
    const proof = createKnowledgeProof(keys.privateKey, 'transfer-intent:123');
    const result = verifyKnowledgeProof({ publicKey: keys.publicKey, message: 'transfer-intent:123' }, proof);
    expect(result.valid).toBe(true);
  });

  it('rejects a modified message', () => {
    const keys = generateKeyPair();
    const proof = createKnowledgeProof(keys.privateKey, 'message-a');
    expect(verifyKnowledgeProof({ publicKey: keys.publicKey, message: 'message-b' }, proof).valid).toBe(false);
  });

  it('rejects a modified response and a substituted key', () => {
    const keys = generateKeyPair();
    const other = generateKeyPair();
    const proof = createKnowledgeProof(keys.privateKey, 'message');
    const tampered = { ...proof, response: '0x' + '1'.padStart(64, '0') };
    expect(verifyKnowledgeProof({ publicKey: keys.publicKey, message: 'message' }, tampered).valid).toBe(false);
    expect(verifyKnowledgeProof({ publicKey: other.publicKey, message: 'message' }, proof).valid).toBe(false);
  });

  it('rejects malformed proof shapes', () => {
    const keys = generateKeyPair();
    expect(verifyKnowledgeProof({ publicKey: keys.publicKey, message: 'x' }, {}).valid).toBe(false);
    expect(verifyKnowledgeProof({ publicKey: 'nope', message: 'x' }, {}).valid).toBe(false);
  });
});
