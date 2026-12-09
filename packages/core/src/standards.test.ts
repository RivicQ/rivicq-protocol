import { describe, it, expect } from 'vitest';
import {
  generateKeyPair,
  keyPairToDidKey,
  parseDidKey,
  createDidKeyDocument,
  didKeyToPublicKeyHex,
  didMatchesPublicKey,
  createDidWebDocument,
  didWebIdentifier,
  checkBsiPolicy,
  parseTonAddress,
  isTonAddress,
  tonAddressToRaw,
  rawTonAddressToFriendly,
} from './index';

const KNOWN_TON_ADDRESS = 'EQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N';

describe('did:key', () => {
  it('derives a secp256k1 did:key and resolves it back to the public key', () => {
    const holder = generateKeyPair();
    const did = keyPairToDidKey(holder.publicKey);
    expect(did.startsWith('did:key:z')).toBe(true);
    const parsed = parseDidKey(did);
    expect(parsed.publicKey).toBe(holder.publicKey);
    expect(parsed.multicodec).toBe('secp256k1-pub');
    expect(didKeyToPublicKeyHex(did)).toBe(holder.publicKey);
    expect(didMatchesPublicKey(did, holder.publicKey)).toBe(true);
  });

  it('rejects a DID that does not bind the key and non-canonical multibase', () => {
    const first = generateKeyPair();
    const second = generateKeyPair();
    expect(didMatchesPublicKey(keyPairToDidKey(first.publicKey), second.publicKey)).toBe(false);
    expect(() => parseDidKey(`${keyPairToDidKey(first.publicKey)}0`)).toThrow(/canonical|valid base58/i);
    expect(() => parseDidKey('did:web:example.com')).toThrow(/did:key/i);
  });

  it('builds a W3C DID document with a multibase verification method', () => {
    const holder = generateKeyPair();
    const did = keyPairToDidKey(holder.publicKey);
    const document = createDidKeyDocument(holder.publicKey);
    expect(document.id).toBe(did);
    expect(document.controller).toBe(did);
    expect(document.verificationMethod[0]?.id).toBe(`${did}#controller`);
    expect(document.verificationMethod[0]?.publicKeyMultibase).toBe(did.slice('did:key:'.length));
    expect(document.authentication).toContain(`${did}#controller`);
  });

  it('constructs did:web identifiers and documents', () => {
    const holder = generateKeyPair();
    expect(didWebIdentifier('protocol.rivicq.com')).toBe('did:web:protocol.rivicq.com');
    expect(didWebIdentifier('localhost:3000', ['tenants', 'acme'])).toBe('did:web:localhost%3A3000:tenants:acme');
    const document = createDidWebDocument('protocol.rivicq.com', holder.publicKey);
    expect(document.id).toBe('did:web:protocol.rivicq.com');
    expect(() => didWebIdentifier('https://protocol.rivicq.com')).toThrow(/hostname/i);
  });
});

describe('BSI TR-02102 mapping', () => {
  it('recommends AES-256 and rejects SHA-1', () => {
    const result = checkBsiPolicy([
      { algorithm: 'AES-256-GCM', keyBits: 256 },
      { algorithm: 'SHA-256' },
      { algorithm: 'SHA-1' },
    ]);
    expect(result.compliant).toBe(false);
    expect(result.findings[0]?.status).toBe('recommended');
    expect(result.findings[2]?.status).toBe('forbidden');
  });

  it('warns on secp256k1 without failing protocol interoperability', () => {
    const result = checkBsiPolicy([{ algorithm: 'schnorr-secp256k1-sha256' }]);
    expect(result.compliant).toBe(true);
    expect(result.findings[0]?.status).toBe('warning');
    expect(result.disclaimer).toMatch(/not a BSI certification/i);
  });

  it('marks unknown algorithms and undersized RSA as non-compliant', () => {
    expect(checkBsiPolicy([{ algorithm: 'mystery-cipher' }]).compliant).toBe(false);
    expect(checkBsiPolicy([{ algorithm: 'RSA', keyBits: 1024 }]).findings[0]?.status).toBe('forbidden');
    expect(checkBsiPolicy([{ algorithm: 'RSA', keyBits: 2048 }]).findings[0]?.status).toBe('warning');
  });
});

describe('TON address validation', () => {
  it('parses and validates a known friendly address', () => {
    const parsed = parseTonAddress(KNOWN_TON_ADDRESS);
    expect(parsed.workchain).toBe(0);
    expect(parsed.bounceable).toBe(true);
    expect(parsed.testnet).toBe(false);
    expect(parsed.raw).toBe('0:83dfd552e63729b472fcbcc8c45ebcc6691702558b68ec7527e1ba403a0f31a8');
    expect(tonAddressToRaw(KNOWN_TON_ADDRESS)).toBe(parsed.raw);
    expect(isTonAddress(KNOWN_TON_ADDRESS)).toBe(true);
  });

  it('round-trips friendly and raw representations', () => {
    const raw = '0:83dfd552e63729b472fcbcc8c45ebcc6691702558b68ec7527e1ba403a0f31a8';
    const friendly = rawTonAddressToFriendly(raw);
    expect(parseTonAddress(friendly).raw).toBe(raw);
    const testnet = rawTonAddressToFriendly(raw, { bounceable: false, testnet: true });
    expect(parseTonAddress(testnet).testnet).toBe(true);
    expect(parseTonAddress(testnet).bounceable).toBe(false);
  });

  it('rejects bad checksums, tags, and malformed input', () => {
    const badChecksum = KNOWN_TON_ADDRESS.slice(0, -1) + (KNOWN_TON_ADDRESS.endsWith('N') ? 'M' : 'N');
    expect(isTonAddress(badChecksum)).toBe(false);
    expect(isTonAddress('not-an-address')).toBe(false);
    expect(isTonAddress('1:83dfd552e63729b472fcbcc8c45ebcc6691702558b68ec7527e1ba403a0f31a8')).toBe(false);
  });
});
