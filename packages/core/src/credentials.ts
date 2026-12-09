import { secp256k1 } from '@noble/curves/secp256k1';
import { PoseidonMerkleTree, verifyMerkleProof } from './merkle';
import { poseidon } from './poseidon';
import { BN254_SCALAR_FIELD, fieldMod, fieldToHex, parseFieldHex } from './field';
import {
  createKnowledgeProof,
  verifyKnowledgeProof,
  type KnowledgeProof,
} from './knowledge';
import { getPublicKeyHex, parsePointHex, parsePrivateKeyHex } from './pedersen';
import {
  bytesToBigInt,
  bytesToHex,
  canonicalJson,
  hexToBytes,
  randomBytes,
  sha256,
  sha256Hex,
  utf8ToBytes,
} from './encoding';
import { fail } from './errors';
import { keyPairToDidKey, parseDidKey } from './did';

export const CREDENTIAL_TYPE = 'RivicQAttributeCredential';
export const CREDENTIAL_VERSION = 1;
export const PRESENTATION_ALGORITHM = 'rivicq-selective-disclosure-v1';

export interface AttributeVaultEntry {
  name: string;
  value: string;
  salt: string;
  pathElements: string[];
  pathIndices: number[];
}

export interface Credential {
  type: typeof CREDENTIAL_TYPE;
  version: typeof CREDENTIAL_VERSION;
  id: string;
  issuer: string;
  issuerPublicKey: string;
  issuedAt: string;
  holderPublicKey: string;
  holderDid: string;
  attributesRoot: string;
  attributeNames: string[];
  schema: string;
  signature: string;
}

export interface IssuedCredential {
  credential: Credential;
  vault: AttributeVaultEntry[];
  warning: string;
}

export interface CredentialPresentation {
  algorithm: typeof PRESENTATION_ALGORITHM;
  version: 1;
  credential: Credential;
  disclosed: AttributeVaultEntry[];
  nonce: string;
  holderProof: KnowledgeProof;
}

export interface CredentialVerificationOptions {
  trustedIssuers?: string[];
}

export interface CredentialVerificationResult {
  valid: boolean;
  reason?: string;
  disclosed?: Record<string, string>;
  issuer?: string;
  holderDid?: string;
}

export interface IssueCredentialInput {
  issuerPrivateKey: string;
  issuerId: string;
  holderPublicKey: string;
  holderDid?: string;
  attributes: Array<{ name: string; value: string | number | boolean }>;
  schema?: string;
  issuedAt?: string;
}

const MAX_ATTRIBUTES = 32;

function validateAttributeName(name: string): string {
  if (typeof name !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/.test(name)) {
    fail('INVALID_INPUT', 'Attribute names must match ^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$.');
  }
  return name;
}

function attributeValueString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  fail('INVALID_INPUT', 'Attribute values must be strings, finite numbers, or booleans.');
}

function fieldFromLabel(label: string): bigint {
  return fieldMod(bytesToBigInt(sha256(utf8ToBytes(label))));
}

export function attributeLeaf(name: string, value: string, saltHex: string): string {
  const nameField = fieldFromLabel(`rivicq-protocol/attribute/name/${name}`);
  const valueField = fieldFromLabel(`rivicq-protocol/attribute/value/${value}`);
  const salt = parseFieldHex(saltHex, 'salt');
  return fieldToHex(poseidon([poseidon([nameField, valueField]), salt]));
}

function issuerPublicKey(privateKey: bigint): string {
  return getPublicKeyHex(privateKey);
}

function signingPayload(credential: Omit<Credential, 'signature'>): string {
  return canonicalJson({
    type: credential.type,
    version: credential.version,
    id: credential.id,
    issuer: credential.issuer,
    issuerPublicKey: credential.issuerPublicKey,
    issuedAt: credential.issuedAt,
    holderPublicKey: credential.holderPublicKey,
    holderDid: credential.holderDid,
    attributesRoot: credential.attributesRoot,
    attributeNames: credential.attributeNames,
    schema: credential.schema,
  });
}

function signPayload(payload: string, privateKey: bigint): string {
  const digest = sha256(utf8ToBytes(payload));
  const signature = secp256k1.sign(digest, scalarBytes(privateKey));
  return '0x' + signature.toCompactHex();
}

function verifySignature(payload: string, signature: string, publicKeyHex: string): boolean {
  try {
    if (typeof signature !== 'string' || !/^0x[0-9a-fA-F]{128}$/.test(signature)) return false;
    const digest = sha256(utf8ToBytes(payload));
    const parsed = secp256k1.Signature.fromCompact(hexToBytes(signature));
    const publicKey = parsePointHex(publicKeyHex, 'issuerPublicKey');
    return secp256k1.verify(parsed.toCompactRawBytes(), digest, publicKey.toRawBytes(true));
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

export function issueCredential(input: IssueCredentialInput): IssuedCredential {
  const privateKey = parsePrivateKeyHex(input.issuerPrivateKey);
  const issuedAt = input.issuedAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(issuedAt))) fail('INVALID_INPUT', 'issuedAt must be an ISO timestamp.');
  if (!Array.isArray(input.attributes) || input.attributes.length === 0 || input.attributes.length > MAX_ATTRIBUTES) {
    fail('INVALID_INPUT', `Credentials require 1–${MAX_ATTRIBUTES} attributes.`);
  }
  const holderPublicKey = parsePointHex(input.holderPublicKey, 'holderPublicKey');
  const names = new Set<string>();
  const vaultEntries: Array<Omit<AttributeVaultEntry, 'pathElements' | 'pathIndices'>> = [];

  for (const attribute of input.attributes) {
    const name = validateAttributeName(attribute.name);
    if (names.has(name)) fail('INVALID_INPUT', 'Attribute names must be unique.');
    names.add(name);
    const value = attributeValueString(attribute.value);
    const salt = fieldToHex(randomFieldSalt());
    vaultEntries.push({ name, value, salt });
  }

  if (typeof input.issuerId !== 'string' || input.issuerId.length === 0) {
    fail('INVALID_INPUT', 'issuerId must be a non-empty string.');
  }
  const leaves = vaultEntries.map((entry) => attributeLeaf(entry.name, entry.value, entry.salt));
  const tree = PoseidonMerkleTree.fromLeaves(leaves);
  const attributeNames = vaultEntries.map((entry) => entry.name);
  const issuerKey = issuerPublicKey(privateKey);
  const holderPublicKeyHex = '0x' + bytesToHex(holderPublicKey.toRawBytes(true));
  const derivedDid = keyPairToDidKey(holderPublicKeyHex);
  if (input.holderDid !== undefined && input.holderDid !== derivedDid) {
    fail('CREDENTIAL_INVALID', 'holderDid does not match the supplied holder public key.');
  }
  const holderDid = derivedDid;

  const unsigned: Omit<Credential, 'signature'> = {
    type: CREDENTIAL_TYPE,
    version: CREDENTIAL_VERSION,
    id:
      'cred_' +
      sha256Hex(
        canonicalJson({
          issuer: input.issuerId,
          holder: holderPublicKeyHex,
          holderDid,
          names: attributeNames,
          issuedAt,
        }),
      ).slice(0, 24),
    issuer: input.issuerId,
    issuerPublicKey: issuerKey,
    issuedAt,
    holderPublicKey: '0x' + bytesToHex(holderPublicKey.toRawBytes(true)),
    holderDid: holderDid,
    attributesRoot: tree.root,
    attributeNames,
    schema: input.schema ?? 'rivicq.attributes.v1',
  };
  const payload = signingPayload(unsigned);
  const signature = signPayload(payload, privateKey);
  const credential: Credential = { ...unsigned, signature };

  const vault: AttributeVaultEntry[] = vaultEntries.map((entry, index) => {
    const proof = tree.getProof(index);
    return {
      ...entry,
      pathElements: proof.pathElements,
      pathIndices: proof.pathIndices,
    };
  });

  return {
    credential,
    vault,
    warning: 'The vault contains private witness material. Never upload it to a server or write it to logs. Only disclose selected entries.',
  };
}

function randomFieldSalt(): bigint {
  const salt = fieldMod(bytesToBigInt(randomBytes(32)));
  return salt === 0n ? 1n : salt;
}

export function presentationMessage(credential: Credential, disclosed: AttributeVaultEntry[], nonce: string): string {
  const credentialDigest = sha256Hex(canonicalJson(credential));
  const disclosedDigest = sha256Hex(canonicalJson(disclosed));
  return `rivicq-protocol/credential-presentation/v1|${credentialDigest}|${disclosedDigest}|${nonce}`;
}

export function presentCredential(input: {
  credential: Credential;
  vault: AttributeVaultEntry[];
  holderPrivateKey: string;
  disclose: string[];
  nonce: string;
}): CredentialPresentation {
  const nonce = validateNonce(input.nonce);
  const holderKey = parsePrivateKeyHex(input.holderPrivateKey);
  const holderPublicKey = getPublicKeyHex(holderKey);
  if (holderPublicKey !== input.credential.holderPublicKey) {
    fail('CREDENTIAL_INVALID', 'Holder key does not match the credential subject.');
  }
  if (!Array.isArray(input.disclose) || input.disclose.length === 0) {
    fail('INVALID_INPUT', 'Select at least one attribute to disclose.');
  }
  const unique = new Set(input.disclose);
  if (unique.size !== input.disclose.length) fail('INVALID_INPUT', 'Disclosed attributes must be unique.');

  const disclosed: AttributeVaultEntry[] = input.disclose.map((name) => {
    if (!input.credential.attributeNames.includes(name)) {
      fail('CREDENTIAL_INVALID', `Credential does not contain attribute "${name}".`);
    }
    const entry = input.vault.find((candidate) => candidate.name === name);
    if (!entry) fail('CREDENTIAL_INVALID', `Vault is missing the opening for "${name}".`);
    return {
      name: entry.name,
      value: entry.value,
      salt: entry.salt,
      pathElements: [...entry.pathElements],
      pathIndices: [...entry.pathIndices],
    };
  });

  const message = presentationMessage(input.credential, disclosed, nonce);
  const holderProof = createKnowledgeProof(holderKey, message);
  return {
    algorithm: PRESENTATION_ALGORITHM,
    version: 1,
    credential: input.credential,
    disclosed,
    nonce,
    holderProof,
  };
}

function validateNonce(nonce: unknown): string {
  if (typeof nonce !== 'string' || nonce.length < 8 || nonce.length > 128) {
    fail('INVALID_INPUT', 'Verifier nonce must be a string between 8 and 128 characters.');
  }
  return nonce;
}

export function verifyCredentialPresentation(
  input: unknown,
  options: CredentialVerificationOptions = {},
): CredentialVerificationResult {
  try {
    if (!input || typeof input !== 'object') throw new Error('Presentation must be an object.');
    const presentation = input as Partial<CredentialPresentation>;
    if (presentation.algorithm !== PRESENTATION_ALGORITHM) throw new Error('Unsupported presentation algorithm.');
    if (presentation.version !== 1) throw new Error('Unsupported presentation version.');
    const credential = presentation.credential as Credential | undefined;
    if (!credential || typeof credential !== 'object') throw new Error('Credential is missing.');
    if (credential.type !== CREDENTIAL_TYPE || credential.version !== CREDENTIAL_VERSION) {
      throw new Error('Unsupported credential type.');
    }
    if (typeof credential.issuer !== 'string' || typeof credential.id !== 'string') throw new Error('Credential metadata is invalid.');
    if (typeof credential.issuerPublicKey !== 'string') throw new Error('Credential issuer key is missing.');
    if (typeof credential.holderPublicKey !== 'string') throw new Error('Credential holder key is missing.');
    if (typeof credential.holderDid !== 'string') throw new Error('Credential holder DID is missing.');
    if (parseDidKey(credential.holderDid).publicKey !== credential.holderPublicKey) {
      throw new Error('Credential holder DID does not bind the holder public key.');
    }
    if (!Array.isArray(credential.attributeNames) || credential.attributeNames.length === 0) {
      throw new Error('Credential attribute list is invalid.');
    }
    if (options.trustedIssuers && !options.trustedIssuers.map((key) => key.toLowerCase()).includes(credential.issuerPublicKey.toLowerCase())) {
      throw new Error('Credential issuer is not trusted by this verifier.');
    }
    const payload = signingPayload(credential);
    if (!verifySignature(payload, credential.signature, credential.issuerPublicKey)) {
      throw new Error('Issuer signature is invalid.');
    }
    const root = parseFieldHex(credential.attributesRoot, 'attributesRoot');
    if (!Array.isArray(presentation.disclosed) || presentation.disclosed.length === 0) {
      throw new Error('Presentation discloses no attributes.');
    }
    const disclosedMap: Record<string, string> = {};
    for (const entry of presentation.disclosed) {
      if (!entry || typeof entry !== 'object') throw new Error('Disclosed attribute entry is malformed.');
      const name = validateAttributeName(entry.name);
      if (!credential.attributeNames.includes(name)) throw new Error(`Attribute "${name}" is not part of the credential.`);
      if (name in disclosedMap) throw new Error('Disclosed attributes must be unique.');
      if (typeof entry.value !== 'string' || typeof entry.salt !== 'string') throw new Error('Disclosed attribute values are malformed.');
      const leaf = attributeLeaf(name, entry.value, entry.salt);
      // The leaf index is not part of the opening; path indices fully determine it.
      const expectedIndex = pathIndicesToIndex(entry.pathIndices);
      const inclusion = verifyMerkleProof({
        root: fieldToHex(root),
        leaf,
        index: expectedIndex,
        pathElements: entry.pathElements,
        pathIndices: entry.pathIndices,
      });
      if (!inclusion.valid) {
        throw new Error(`Attribute "${name}" is not included in the signed attributes root.`);
      }
      disclosedMap[name] = entry.value;
    }
    const nonce = validateNonce(presentation.nonce);
    const message = presentationMessage(credential, presentation.disclosed, nonce);
    const holderCheck = verifyKnowledgeProof(
      { publicKey: credential.holderPublicKey, message },
      presentation.holderProof,
    );
    if (!holderCheck.valid) throw new Error(holderCheck.reason ?? 'Holder proof of possession is invalid.');
    return {
      valid: true,
      disclosed: disclosedMap,
      issuer: credential.issuer,
      holderDid: credential.holderDid,
    };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid credential presentation.' };
  }
}

function pathIndicesToIndex(indices: number[]): number {
  let index = 0;
  for (let level = 0; level < indices.length; level++) {
    const bit = indices[level];
    if (bit !== 0 && bit !== 1) throw new Error('Merkle path indices must be 0 or 1.');
    index |= bit << level;
  }
  return index;
}

/**
 * Demonstration issuer key. This key is intentionally public and deterministic.
 * It must never be used outside the public playground.
 */
export function getDemoIssuer(): { issuerId: string; privateKey: string; publicKey: string; warning: string } {
  const digest = bytesToBigInt(sha256(utf8ToBytes('rivicq-protocol/demo-issuer/v1')));
  let scalar = fieldMod(digest) % secp256k1.CURVE.n;
  if (scalar === 0n) scalar = 1n;
  const hex = '0x' + scalar.toString(16).padStart(64, '0');
  return {
    issuerId: 'did:demo:rivicq-protocol',
    privateKey: hex,
    publicKey: getPublicKeyHex(scalar),
    warning: 'DEMO ISSUER KEY — deterministic and public. Any party can mint demo credentials. Not an identity authority.',
  };
}

export const DEMO_ISSUER = getDemoIssuer();

export function presentationDigest(presentation: CredentialPresentation): string {
  return sha256Hex(canonicalJson({
    credential: presentation.credential,
    disclosed: presentation.disclosed,
    nonce: presentation.nonce,
  }));
}

export { BN254_SCALAR_FIELD };
