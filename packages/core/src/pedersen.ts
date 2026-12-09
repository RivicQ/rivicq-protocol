import { secp256k1 } from '@noble/curves/secp256k1';
import { sha256, utf8ToBytes, bytesToHex, hexToBytes, bytesToBigInt, bigIntToBytes } from './encoding';
import { fail } from './errors';

export const SECP256K1_ORDER = secp256k1.CURVE.n;
const Point = secp256k1.ProjectivePoint;
const G = Point.BASE;

export function modOrder(value: bigint): bigint {
  const result = value % SECP256K1_ORDER;
  return result >= 0n ? result : result + SECP256K1_ORDER;
}

export function scalarToHex(value: bigint): string {
  return '0x' + bytesToHex(bigIntToBytes(modOrder(value), 32));
}

export function parseScalarHex(value: unknown, name = 'scalar', options?: { allowZero?: boolean }): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) {
    fail('INVALID_SCALAR', `${name} must be a 0x-prefixed hex scalar.`);
  }
  const scalar = bytesToBigInt(hexToBytes(value));
  if (scalar >= SECP256K1_ORDER) fail('INVALID_SCALAR', `${name} is not a canonical secp256k1 scalar.`);
  if (!options?.allowZero && scalar === 0n) fail('INVALID_SCALAR', `${name} must not be zero.`);
  return scalar;
}

export function pointToHex(point: InstanceType<typeof Point>): string {
  return '0x' + bytesToHex(point.toRawBytes(true));
}

export function parsePointHex(value: unknown, name = 'point'): InstanceType<typeof Point> {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{66}$/.test(value)) {
    fail('INVALID_POINT', `${name} must be a compressed secp256k1 point.`);
  }
  try {
    const point = Point.fromHex(hexToBytes(value));
    if (point.equals(Point.ZERO)) fail('INVALID_POINT', `${name} must not be the identity.`);
    return point;
  } catch (error) {
    if (error instanceof Error && error.name === 'ProtocolError') throw error;
    fail('INVALID_POINT', `${name} is not a valid secp256k1 point.`);
  }
}

let cachedH: InstanceType<typeof Point> | null = null;

/**
 * Second Pedersen generator with unknown discrete logarithm with respect to G.
 * Derived by hashing candidate x-coordinates until a curve point is found
 * (nothing-up-my-sleeve); the discrete log is not known to RivicQ.
 */
export function pedersenH(): InstanceType<typeof Point> {
  if (cachedH) return cachedH;
  for (let counter = 0; counter < 1024; counter++) {
    const digest = sha256(utf8ToBytes(`rivicq-protocol/pedersen-generator-H/v1/${counter}`));
    const compressed = new Uint8Array(33);
    compressed[0] = 0x02;
    compressed.set(digest, 1);
    try {
      const candidate = Point.fromHex(compressed);
      if (!candidate.equals(G) && !candidate.equals(Point.ZERO)) {
        cachedH = candidate;
        return candidate;
      }
    } catch {
      // Candidate x-coordinate is not on secp256k1; continue.
    }
  }
  fail('INVALID_POINT', 'Unable to derive the Pedersen H generator.');
}

export function randomScalar(): bigint {
  for (;;) {
    const random = bytesToBigInt(sha256BytesWithCounter());
    const scalar = modOrder(random);
    if (scalar !== 0n) return scalar;
  }
}

let counter = 0n;
function sha256BytesWithCounter(): Uint8Array {
  const random = new Uint8Array(64);
  globalThis.crypto.getRandomValues(random);
  counter += 1n;
  return sha256(new Uint8Array([...random, ...bigIntToBytes(counter, 8)]));
}

export function mulPoint(point: InstanceType<typeof Point>, scalar: bigint): InstanceType<typeof Point> {
  const normalized = modOrder(scalar);
  return normalized === 0n ? Point.ZERO : point.multiply(normalized);
}

export function getPublicKeyHex(privateKey: bigint): string {
  if (privateKey <= 0n || privateKey >= SECP256K1_ORDER) {
    fail('INVALID_KEY', 'Private key must be a non-zero secp256k1 scalar.');
  }
  return '0x' + bytesToHex(secp256k1.getPublicKey(bigIntToBytes(privateKey, 32), true));
}

export function generateKeyPair(): { privateKey: string; publicKey: string } {
  const privateKey = randomScalar();
  return { privateKey: scalarToHex(privateKey), publicKey: getPublicKeyHex(privateKey) };
}

export function parsePrivateKeyHex(value: unknown): bigint {
  return parseScalarHex(value, 'privateKey');
}

export function scalarFromHash(parts: string[]): bigint {
  const digest = bytesToBigInt(sha256(utf8ToBytes(parts.join('|'))));
  const scalar = modOrder(digest);
  return scalar === 0n ? 1n : scalar;
}

export { Point, G };
