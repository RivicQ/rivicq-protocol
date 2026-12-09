import { poseidon } from './poseidon';
import { fieldToHex, parseFieldHex } from './field';
import { fail } from './errors';

export interface MerkleProof {
  /** Root as a 0x-prefixed field element. */
  root: string;
  /** Sibling hashes from leaf level upwards. */
  pathElements: string[];
  /** 0 when the current node is a left child, 1 when right. */
  pathIndices: number[];
  /** Leaf value as a 0x-prefixed field element. */
  leaf: string;
  /** Leaf position in the tree. */
  index: number;
  /** Tree depth (number of path elements). */
  depth: number;
}

export interface MerkleTreeSnapshot {
  depth: number;
  leafCount: number;
  capacity: number;
  root: string;
  leaves: string[];
  levels: string[][];
}

/**
 * Poseidon Merkle tree over the BN254 scalar field. Leaves are field
 * elements; internal nodes are poseidon2(left, right). The tree is padded
 * with zero leaves up to 2^depth.
 */
export class PoseidonMerkleTree {
  readonly depth: number;
  readonly capacity: number;
  private readonly leafValues: bigint[];
  private readonly levelValues: bigint[][];

  private constructor(leaves: bigint[], depth: number) {
    this.depth = depth;
    this.capacity = 1 << depth;
    this.leafValues = leaves;
    this.levelValues = this.buildLevels(leaves, depth);
  }

  static fromLeaves(rawLeaves: Array<bigint | string>, options?: { depth?: number }): PoseidonMerkleTree {
    if (!Array.isArray(rawLeaves) || rawLeaves.length === 0) {
      fail('INVALID_INPUT', 'A Merkle tree requires at least one leaf.');
    }
    if (rawLeaves.length > 4096) {
      fail('INVALID_INPUT', 'A Merkle tree is limited to 4096 leaves.');
    }
    const leaves = rawLeaves.map((leaf, index) =>
      typeof leaf === 'string' ? parseFieldHex(leaf, `leaf[${index}]`) : parseFieldHex(fieldToHex(leaf), `leaf[${index}]`),
    );
    const minimumDepth = Math.max(1, Math.ceil(Math.log2(leaves.length)));
    const depth = options?.depth ?? minimumDepth;
    if (!Number.isInteger(depth) || depth < minimumDepth || depth > 16) {
      fail('INVALID_INPUT', `Depth must be an integer between ${minimumDepth} and 16 for this leaf count.`);
    }
    return new PoseidonMerkleTree(leaves, depth);
  }

  private buildLevels(leaves: bigint[], depth: number): bigint[][] {
    const capacity = 1 << depth;
    const base: bigint[] = new Array(capacity).fill(0n);
    leaves.forEach((leaf, index) => {
      base[index] = leaf;
    });
    const levels: bigint[][] = [base];
    for (let level = 1; level <= depth; level++) {
      const previous = levels[level - 1]!;
      const next: bigint[] = new Array(previous.length / 2);
      for (let i = 0; i < next.length; i++) {
        next[i] = poseidon([previous[i * 2]!, previous[i * 2 + 1]!]);
      }
      levels.push(next);
    }
    return levels;
  }

  get root(): string {
    return fieldToHex(this.levelValues[this.depth]![0]!);
  }

  get leafCount(): number {
    return this.leafValues.length;
  }

  getLeaf(index: number): string {
    if (!Number.isInteger(index) || index < 0 || index >= this.leafValues.length) {
      fail('INVALID_INPUT', 'Leaf index is out of range.');
    }
    return fieldToHex(this.leafValues[index]!);
  }

  getProof(index: number): MerkleProof {
    if (!Number.isInteger(index) || index < 0 || index >= this.leafValues.length) {
      fail('INVALID_INPUT', 'Leaf index is out of range.');
    }
    const pathElements: string[] = [];
    const pathIndices: number[] = [];
    let cursor = index;
    for (let level = 0; level < this.depth; level++) {
      const siblings = this.levelValues[level]!;
      const siblingIndex = cursor ^ 1;
      pathIndices.push(cursor % 2);
      pathElements.push(fieldToHex(siblings[siblingIndex]!));
      cursor = Math.floor(cursor / 2);
    }
    return {
      root: this.root,
      pathElements,
      pathIndices,
      leaf: fieldToHex(this.leafValues[index]!),
      index,
      depth: this.depth,
    };
  }

  snapshot(): MerkleTreeSnapshot {
    return {
      depth: this.depth,
      leafCount: this.leafCount,
      capacity: this.capacity,
      root: this.root,
      leaves: this.leafValues.map((leaf) => fieldToHex(leaf)),
      levels: this.levelValues.map((level) => level.map((value) => fieldToHex(value))),
    };
  }
}

export interface MerkleVerificationInput {
  root: string;
  leaf: string;
  index: number;
  pathElements: string[];
  pathIndices: number[];
}

export function verifyMerkleProof(input: MerkleVerificationInput): { valid: boolean; reason?: string } {
  try {
    if (!input || typeof input !== 'object') throw new Error('Missing proof.');
    const root = parseFieldHex(input.root, 'root');
    let current = parseFieldHex(input.leaf, 'leaf');
    const elements = input.pathElements;
    const indices = input.pathIndices;
    if (!Array.isArray(elements) || !Array.isArray(indices)) throw new Error('Malformed path.');
    if (elements.length !== indices.length || elements.length < 1 || elements.length > 32) {
      throw new Error('Path length is invalid.');
    }
    if (!Number.isInteger(input.index) || input.index < 0 || input.index >= 2 ** elements.length) {
      throw new Error('Leaf index is out of range.');
    }
    for (let level = 0; level < elements.length; level++) {
      const sibling = parseFieldHex(elements[level], `pathElements[${level}]`);
      const direction = indices[level];
      if (direction !== 0 && direction !== 1) throw new Error('Path indices must be 0 or 1.');
      const expectedDirection = Math.floor(input.index / 2 ** level) % 2;
      if (direction !== expectedDirection) throw new Error('Path index does not match leaf index.');
      current = direction === 0 ? poseidon([current, sibling]) : poseidon([sibling, current]);
    }
    if (current !== root) return { valid: false, reason: 'Computed root does not match the expected root.' };
    return { valid: true };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid Merkle proof.' };
  }
}
