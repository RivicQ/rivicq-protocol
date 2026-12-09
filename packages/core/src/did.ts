import { base58 } from '@scure/base';
import { fail } from './errors';
import { bytesToHex, hexToBytes } from './encoding';
import { parsePointHex, pointToHex } from './pedersen';

export const DID_KEY_METHOD = 'did:key';
export const DID_KEY_PREFIX = 'did:key:';
export const SECP256K1_MULTICODEC = Uint8Array.from([0xe7, 0x01]);

export interface DidDocumentVerificationMethod {
  id: string;
  type: string;
  controller: string;
  publicKeyMultibase: string;
}

export interface DidDocument {
  '@context': string[];
  id: string;
  controller: string;
  verificationMethod: DidDocumentVerificationMethod[];
  authentication: string[];
  assertionMethod: string[];
  capabilityInvocation: string[];
}

function compressedPublicKey(publicKeyHex: string): Uint8Array {
  const point = parsePointHex(publicKeyHex, 'publicKey');
  return point.toRawBytes(true);
}

function multibaseFromBytes(bytes: Uint8Array): string {
  return `z${base58.encode(bytes)}`;
}

function bytesFromMultibase(multibase: string): Uint8Array {
  if (typeof multibase !== 'string' || !multibase.startsWith('z') || multibase.length < 2) {
    fail('INVALID_KEY', 'DID multibase value must use base58btc (z-prefixed).');
  }
  try {
    return base58.decode(multibase.slice(1));
  } catch {
    fail('INVALID_KEY', 'DID multibase value is not valid base58btc.');
  }
}

export function keyToMultibase(publicKeyHex: string): string {
  const key = compressedPublicKey(publicKeyHex);
  const bytes = new Uint8Array(SECP256K1_MULTICODEC.length + key.length);
  bytes.set(SECP256K1_MULTICODEC, 0);
  bytes.set(key, SECP256K1_MULTICODEC.length);
  return multibaseFromBytes(bytes);
}

export function keyPairToDidKey(publicKeyHex: string): string {
  return `${DID_KEY_PREFIX}${keyToMultibase(publicKeyHex)}`;
}

export function parseDidKey(did: string): {
  did: string;
  publicKey: string;
  publicKeyMultibase: string;
  multicodec: string;
} {
  if (typeof did !== 'string' || !did.startsWith(DID_KEY_PREFIX)) {
    fail('INVALID_KEY', `DID must use the ${DID_KEY_METHOD} method.`);
  }
  const multibase = did.slice(DID_KEY_PREFIX.length);
  const bytes = bytesFromMultibase(multibase);
  if (bytes.length !== SECP256K1_MULTICODEC.length + 33) {
    fail('INVALID_KEY', 'did:key secp256k1 values must contain a compressed 33-byte public key.');
  }
  if (bytes[0] !== SECP256K1_MULTICODEC[0] || bytes[1] !== SECP256K1_MULTICODEC[1]) {
    fail('INVALID_KEY', 'did:key uses an unsupported multicodec. Expected secp256k1-pub (0xe7 0x01).');
  }
  const publicKeyBytes = bytes.slice(2);
  const publicKeyHex = `0x${bytesToHex(publicKeyBytes)}`;
  parsePointHex(publicKeyHex, 'publicKey');
  const canonical = keyPairToDidKey(publicKeyHex);
  if (canonical !== did) {
    fail('INVALID_KEY', 'did:key value is not canonical.');
  }
  return {
    did,
    publicKey: publicKeyHex,
    publicKeyMultibase: multibase,
    multicodec: 'secp256k1-pub',
  };
}

export function didKeyToPublicKeyHex(did: string): string {
  return parseDidKey(did).publicKey;
}

export function createDidKeyDocument(publicKeyHex: string): DidDocument {
  const did = keyPairToDidKey(publicKeyHex);
  const keyId = `${did}#controller`;
  return {
    '@context': [
      'https://www.w3.org/ns/did/v1',
      'https://w3id.org/security/suites/secp256k1-2019/v1',
    ],
    id: did,
    controller: did,
    verificationMethod: [
      {
        id: keyId,
        type: 'EcdsaSecp256k1VerificationKey2019',
        controller: did,
        publicKeyMultibase: keyToMultibase(publicKeyHex),
      },
    ],
    authentication: [keyId],
    assertionMethod: [keyId],
    capabilityInvocation: [keyId],
  };
}

export function didWebIdentifier(domain: string, path: string[] = []): string {
  if (typeof domain !== 'string' || !/^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/.test(domain)) {
    fail('INVALID_INPUT', 'did:web domain must be a hostname with optional port and no scheme or path.');
  }
  const encodedDomain = domain.toLowerCase().replace(/:/g, '%3A');
  const segments = path.map((segment) => {
    if (typeof segment !== 'string' || segment.length === 0 || !/^[a-zA-Z0-9._-]+$/.test(segment)) {
      fail('INVALID_INPUT', 'did:web path segments must be non-empty and URL-safe.');
    }
    return encodeURIComponent(segment);
  });
  return ['did:web', encodedDomain, ...segments].join(':');
}

export function createDidWebDocument(domain: string, publicKeyHex: string, path: string[] = []): DidDocument {
  const did = didWebIdentifier(domain, path);
  const keyId = `${did}#controller`;
  return {
    '@context': [
      'https://www.w3.org/ns/did/v1',
      'https://w3id.org/security/suites/secp256k1-2019/v1',
    ],
    id: did,
    controller: did,
    verificationMethod: [
      {
        id: keyId,
        type: 'EcdsaSecp256k1VerificationKey2019',
        controller: did,
        publicKeyMultibase: keyToMultibase(publicKeyHex),
      },
    ],
    authentication: [keyId],
    assertionMethod: [keyId],
    capabilityInvocation: [keyId],
  };
}

export function didMatchesPublicKey(did: string, publicKeyHex: string): boolean {
  try {
    return didKeyToPublicKeyHex(did) === pointToHex(parsePointHex(publicKeyHex, 'publicKey'));
  } catch {
    return false;
  }
}

export function assertDidBindsKey(did: string, publicKeyHex: string): void {
  const expected = keyPairToDidKey(publicKeyHex);
  if (did !== expected) {
    fail('INVALID_KEY', 'DID does not resolve to the supplied public key.');
  }
}

export function publicKeyBytesToMultibase(bytes: Uint8Array): string {
  if (bytes.length !== 33) fail('INVALID_KEY', 'Expected a compressed 33-byte secp256k1 public key.');
  return keyToMultibase(`0x${bytesToHex(bytes)}`);
}

export function multibaseToPublicKeyBytes(multibase: string): Uint8Array {
  const bytes = bytesFromMultibase(multibase);
  if (bytes.length !== SECP256K1_MULTICODEC.length + 33) {
    fail('INVALID_KEY', 'Unsupported multibase key length.');
  }
  return hexToBytes(`0x${bytesToHex(bytes.slice(2))}`);
}
