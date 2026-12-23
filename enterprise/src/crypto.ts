import { secp256k1 } from '@noble/curves/secp256k1';
import { hmac } from '@noble/hashes/hmac';
import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { sha256 as nobleSha256 } from '@noble/hashes/sha256';
import { hkdf } from '@noble/hashes/hkdf';
import {
  bytesToHex,
  canonicalJson,
  fromBase64Url,
  hexToBytes,
  parsePrivateKeyHex,
  randomBytes,
  sha256Hex,
  toBase64Url,
  utf8ToBytes,
} from '@rivicq/protocol-core';

export const PBKDF2_ITERATIONS = 310_000;
export const SESSION_TOKEN_PATTERN = /^[0-9a-f-]{36}\.[0-9a-f]{64}$/;

export function randomId(): string {
  return crypto.randomUUID();
}

export function randomToken(bytes = 32): string {
  return toBase64Url(randomBytes(bytes));
}

export function hashToken(value: string): string {
  return sha256Hex(value);
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  if (typeof password !== 'string' || password.length < 12 || password.length > 256) {
    throw new EnterpriseCryptoError('Password must be 12–256 characters.');
  }
  const salt = randomBytes(16);
  const derived = pbkdf2(nobleSha256, utf8ToBytes(password), salt, {
    c: PBKDF2_ITERATIONS,
    dkLen: 32,
  });
  return { hash: bytesToHex(derived), salt: bytesToHex(salt) };
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0 || password.length > 256) return false;
  try {
    const derived = pbkdf2(nobleSha256, utf8ToBytes(password), hexToBytes(salt), {
      c: PBKDF2_ITERATIONS,
      dkLen: 32,
    });
    return constantTimeEqualHex(bytesToHex(derived), hash);
  } catch {
    return false;
  }
}

export function signSessionId(sessionId: string, secret: string): string {
  return bytesToHex(hmac(nobleSha256, utf8ToBytes(secret), utf8ToBytes(sessionId)));
}

export function createSessionToken(sessionId: string, secret: string): string {
  return `${sessionId}.${signSessionId(sessionId, secret)}`;
}

export function parseSessionToken(token: string | undefined, secret: string): string | null {
  if (!token || !SESSION_TOKEN_PATTERN.test(token)) return null;
  const [sessionId, signature] = token.split('.');
  if (!sessionId || !signature) return null;
  const expected = signSessionId(sessionId, secret);
  return constantTimeEqualHex(signature, expected) ? sessionId : null;
}

export function csrfToken(): string {
  return randomToken(24);
}

export interface ApiKeyMaterial {
  token: string;
  prefix: string;
  hash: string;
}

export function createApiKey(environment: 'live' | 'test' = 'live'): ApiKeyMaterial {
  const prefix = bytesToHex(randomBytes(6));
  const secret = randomToken(32);
  return {
    token: `rq_${environment}_${prefix}_${secret}`,
    prefix,
    hash: hashToken(secret),
  };
}

export function parseApiKey(token: string | null | undefined): { prefix: string; secret: string } | null {
  if (!token) return null;
  const match = /^rq_(live|test)_([0-9a-f]{12})_([A-Za-z0-9_-]{20,64})$/.exec(token.trim());
  if (!match || !match[2] || !match[3]) return null;
  return { prefix: match[2], secret: match[3] };
}

export function signDetached(payload: string, privateKeyHex: string): string {
  const privateKey = parsePrivateKeyHex(privateKeyHex);
  const digest = nobleSha256(utf8ToBytes(payload));
  return '0x' + secp256k1.sign(digest, scalarBytes(privateKey)).toCompactHex();
}

export function verifyDetached(payload: string, signature: string, publicKeyHex: string): boolean {
  try {
    if (!/^0x[0-9a-fA-F]{128}$/.test(signature)) return false;
    const digest = nobleSha256(utf8ToBytes(payload));
    const parsed = secp256k1.Signature.fromCompact(hexToBytes(signature));
    const point = secp256k1.ProjectivePoint.fromHex(hexToBytes(publicKeyHex));
    return secp256k1.verify(parsed.toCompactRawBytes(), digest, point.toRawBytes(true));
  } catch {
    return false;
  }
}

function scalarBytes(value: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let copy = value;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(copy & 0xffn);
    copy >>= 8n;
  }
  return out;
}

function masterKeyBytes(masterSecret: string): Uint8Array {
  if (typeof masterSecret !== 'string' || masterSecret.length < 16) {
    throw new EnterpriseCryptoError('The enterprise master key must be at least 16 characters.');
  }
  return hkdf(
    nobleSha256,
    utf8ToBytes(masterSecret),
    utf8ToBytes('rivicq-enterprise-kms-salt'),
    utf8ToBytes('issuer-private-key-v1'),
    32,
  );
}

export interface SealedValue {
  iv: string;
  ciphertext: string;
}

export async function sealValue(plaintext: string, masterSecret: string, context: string): Promise<SealedValue> {
  const keyBytes = masterKeyBytes(masterSecret);
  const key = await crypto.subtle.importKey('raw', toArrayBuffer(keyBytes), 'AES-GCM', false, ['encrypt']);
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(utf8ToBytes(context)) },
    key,
    toArrayBuffer(utf8ToBytes(plaintext)),
  );
  return { iv: toBase64Url(iv), ciphertext: toBase64Url(new Uint8Array(ciphertext)) };
}

export async function openValue(sealed: SealedValue, masterSecret: string, context: string): Promise<string> {
  const keyBytes = masterKeyBytes(masterSecret);
  const key = await crypto.subtle.importKey('raw', toArrayBuffer(keyBytes), 'AES-GCM', false, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64Url(sealed.iv)), additionalData: toArrayBuffer(utf8ToBytes(context)) },
    key,
    toArrayBuffer(fromBase64Url(sealed.ciphertext)),
  );
  return new TextDecoder().decode(plaintext);
}

export function canonicalPayload(value: unknown): string {
  return canonicalJson(value);
}

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(value.length);
  copy.set(value);
  return copy.buffer;
}

export class EnterpriseCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnterpriseCryptoError';
  }
}
