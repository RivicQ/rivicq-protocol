import { fromBase64Url, toArrayBuffer, toBase64Url, utf8ToBytes } from './encoding';
import { fail } from './errors';

export const ECIES_ALGORITHM = 'p256-ecdh-hkdf-sha256-aes-256-gcm';
export const ECIES_VERSION = 1;
const HKDF_SALT = utf8ToBytes('rivicq-protocol/ecies/v1/hkdf-salt');
const HKDF_INFO = utf8ToBytes('rivicq-protocol/ecies/v1/key');
const IV_BYTES = 12;

export interface ECIESKeyPair {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

export interface ECIESEnvelope {
  version: typeof ECIES_VERSION;
  algorithm: typeof ECIES_ALGORITHM;
  ephemeralPublicKey: string;
  iv: string;
  ciphertext: string;
  aad?: string;
}

function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    fail('INVALID_INPUT', 'WebCrypto (crypto.subtle) is required for ECIES.');
  }
  return globalThis.crypto.subtle;
}

export async function generateEciesKeyPair(): Promise<ECIESKeyPair> {
  const pair = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const publicKeyJwk = await subtle().exportKey('jwk', pair.publicKey);
  const privateKeyJwk = await subtle().exportKey('jwk', pair.privateKey);
  return { publicKeyJwk, privateKeyJwk };
}

async function importRecipientPublicKey(recipientPublicKeyJwk: JsonWebKey): Promise<CryptoKey> {
  if (!recipientPublicKeyJwk || recipientPublicKeyJwk.kty !== 'EC' || recipientPublicKeyJwk.crv !== 'P-256') {
    fail('INVALID_KEY', 'Recipient public key must be a P-256 JWK.');
  }
  try {
    return await subtle().importKey(
      'jwk',
      recipientPublicKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      [],
    );
  } catch {
    fail('INVALID_KEY', 'Recipient public key is not a valid P-256 JWK.');
  }
}

async function importRecipientPrivateKey(privateKeyJwk: JsonWebKey): Promise<CryptoKey> {
  if (!privateKeyJwk || privateKeyJwk.kty !== 'EC' || privateKeyJwk.crv !== 'P-256' || !privateKeyJwk.d) {
    fail('INVALID_KEY', 'Recipient private key must be a P-256 JWK with a private component.');
  }
  try {
    return await subtle().importKey(
      'jwk',
      privateKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    );
  } catch {
    fail('INVALID_KEY', 'Recipient private key is not a valid P-256 JWK.');
  }
}

async function deriveAesKey(privateKey: CryptoKey, publicKey: CryptoKey, ephemeralPublicKey: Uint8Array): Promise<CryptoKey> {
  const shared = await subtle().deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256);
  const hkdfMaterial = await subtle().importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const info = new Uint8Array(HKDF_INFO.length + ephemeralPublicKey.length);
  info.set(HKDF_INFO);
  info.set(ephemeralPublicKey, HKDF_INFO.length);
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: toArrayBuffer(HKDF_SALT), info: toArrayBuffer(info) },
    hkdfMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptEcies(
  plaintext: string | Uint8Array,
  recipientPublicKeyJwk: JsonWebKey,
  aad?: string,
): Promise<ECIESEnvelope> {
  if (typeof plaintext === 'string' && plaintext.length === 0) {
    fail('INVALID_INPUT', 'Plaintext must not be empty.');
  }
  const bytes = typeof plaintext === 'string' ? utf8ToBytes(plaintext) : plaintext;
  if (bytes.length === 0) fail('INVALID_INPUT', 'Plaintext must not be empty.');
  if (bytes.length > 64 * 1024) fail('INVALID_INPUT', 'ECIES plaintext is limited to 64 KiB.');

  const recipient = await importRecipientPublicKey(recipientPublicKeyJwk);
  const ephemeral = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const ephemeralPublicRaw = new Uint8Array(await subtle().exportKey('raw', ephemeral.publicKey));
  const aesKey = await deriveAesKey(ephemeral.privateKey, recipient, ephemeralPublicRaw);
  const iv = new Uint8Array(IV_BYTES);
  globalThis.crypto.getRandomValues(iv);
  const additionalData = aad === undefined ? undefined : utf8ToBytes(aad);
  const ciphertext = await subtle().encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), ...(additionalData ? { additionalData: toArrayBuffer(additionalData) } : {}) },
    aesKey,
    toArrayBuffer(bytes),
  );

  return {
    version: ECIES_VERSION,
    algorithm: ECIES_ALGORITHM,
    ephemeralPublicKey: toBase64Url(ephemeralPublicRaw),
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(new Uint8Array(ciphertext)),
    ...(aad !== undefined ? { aad } : {}),
  };
}

export async function decryptEcies(
  envelopeInput: unknown,
  recipientPrivateKeyJwk: JsonWebKey,
): Promise<Uint8Array> {
  if (!envelopeInput || typeof envelopeInput !== 'object') {
    fail('INVALID_INPUT', 'ECIES envelope must be an object.');
  }
  const envelope = envelopeInput as Partial<ECIESEnvelope>;
  if (envelope.version !== ECIES_VERSION) fail('INVALID_INPUT', 'Unsupported ECIES envelope version.');
  if (envelope.algorithm !== ECIES_ALGORITHM) fail('INVALID_INPUT', 'Unsupported ECIES algorithm.');
  if (typeof envelope.ephemeralPublicKey !== 'string' || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string') {
    fail('INVALID_INPUT', 'ECIES envelope is missing required fields.');
  }
  if (envelope.aad !== undefined && typeof envelope.aad !== 'string') {
    fail('INVALID_INPUT', 'ECIES envelope aad must be a string.');
  }
  try {
    const ephemeralPublicRaw = fromBase64Url(envelope.ephemeralPublicKey);
    const iv = fromBase64Url(envelope.iv);
    const ciphertext = fromBase64Url(envelope.ciphertext);
    if (ephemeralPublicRaw.length !== 65 || iv.length !== IV_BYTES || ciphertext.length <= 16) {
      throw new Error('Malformed envelope encoding.');
    }
    const ephemeralPublicKey = await subtle().importKey(
      'raw',
      toArrayBuffer(ephemeralPublicRaw),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      [],
    );
    const privateKey = await importRecipientPrivateKey(recipientPrivateKeyJwk);
    const aesKey = await deriveAesKey(privateKey, ephemeralPublicKey, ephemeralPublicRaw);
    const additionalData = envelope.aad === undefined ? undefined : utf8ToBytes(envelope.aad);
    const plaintext = await subtle().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv), ...(additionalData ? { additionalData: toArrayBuffer(additionalData) } : {}) },
      aesKey,
      toArrayBuffer(ciphertext),
    );
    return new Uint8Array(plaintext);
  } catch (error) {
    if (error instanceof Error && error.name === 'ProtocolError') throw error;
    fail('ECIES_DECRYPT_FAILED', 'ECIES decryption failed: wrong key or tampered envelope.');
  }
}
