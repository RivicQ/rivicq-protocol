import { sha256 as nobleSha256 } from '@noble/hashes/sha256';
import { bytesToNumberBE, numberToBytesBE } from '@noble/curves/abstract/utils';
import { fail } from './errors';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function utf8ToBytes(value: string): Uint8Array {
  return encoder.encode(value);
}

export function bytesToUtf8(value: Uint8Array): string {
  return decoder.decode(value);
}

export function bytesToHex(value: Uint8Array): string {
  let out = '';
  for (const byte of value) out += byte.toString(16).padStart(2, '0');
  return out;
}

export function hexToBytes(value: string): Uint8Array {
  const normalized = value.startsWith('0x') ? value.slice(2) : value;
  if (normalized.length === 0 || normalized.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(normalized)) {
    fail('INVALID_HEX', 'Value is not valid hexadecimal.');
  }
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function sha256(input: Uint8Array | string): Uint8Array {
  return nobleSha256(typeof input === 'string' ? utf8ToBytes(input) : input);
}

export function sha256Hex(input: Uint8Array | string): string {
  return bytesToHex(sha256(input));
}

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0 || length > 4096) {
    fail('INVALID_INPUT', 'Invalid random byte length.');
  }
  const out = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    fail('INVALID_INPUT', 'A cryptographically secure random source is unavailable.');
  }
  globalThis.crypto.getRandomValues(out);
  return out;
}

export function bytesToBigInt(bytes: Uint8Array): bigint {
  return bytes.length === 0 ? 0n : bytesToNumberBE(bytes);
}

export function bigIntToBytes(value: bigint, length = 32): Uint8Array {
  if (value < 0n) fail('ENCODING_ERROR', 'Cannot encode a negative integer as bytes.');
  const hex = value.toString(16);
  if (hex.length > length * 2) fail('ENCODING_ERROR', 'Integer does not fit in requested byte length.');
  return numberToBytesBE(value, length);
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(value: string): Uint8Array {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]*$/.test(value)) {
    fail('ENCODING_ERROR', 'Value is not valid base64url.');
  }
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  try {
    if (typeof atob === 'function') {
      const binary = atob(base64);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(base64, 'base64'));
  } catch {
    fail('ENCODING_ERROR', 'Value is not valid base64url.');
  }
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) out[key] = sortValue(record[key]);
    return out;
  }
  return value;
}

export function longHexToField(value: string): bigint {
  const bytes = hexToBytes(value);
  if (bytes.length > 64) fail('INVALID_HEX', 'Hash is longer than 64 bytes.');
  return bytesToBigInt(bytes);
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}
