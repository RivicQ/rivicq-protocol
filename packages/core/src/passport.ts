import { secp256k1 } from '@noble/curves/secp256k1';
import { PoseidonMerkleTree, verifyMerkleProof } from './merkle';
import { createPedersenCommitment, MAX_COMMITMENT_VALUE } from './commitment';
import { createKnowledgeProof, verifyKnowledgeProof, type KnowledgeProof } from './knowledge';
import { MAX_RANGE_BITS, createRangeProof, verifyRangeProof, type RangeProof } from './range';
import { fieldMod, fieldToHex, parseFieldHex } from './field';
import {
  G,
  getPublicKeyHex,
  modOrder,
  mulPoint,
  parsePointHex,
  parsePrivateKeyHex,
  parseScalarHex,
  pointToHex,
  randomScalar,
  scalarFromHash,
  scalarToHex,
} from './pedersen';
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
import { attributeLeaf, getDemoIssuer, type AttributeVaultEntry } from './credentials';
import {
  ARCIUM_SEAL_ALGORITHM,
  verifySealedEnvelope,
  type SealedComputeEnvelope,
} from './arcium';

export const PASSPORT_TYPE = 'RivicQPrivacyPassport';
export const PASSPORT_VERSION = 1;
export const PASSPORT_PRESENTATION_ALGORITHM = 'rivicq-privacy-passport-v1';
export const PASSPORT_PRESENTATION_VERSION = 1;
export const PASSPORT_LEVEL_NAMES = {
  0: 'Pseudonymous',
  1: 'Verified',
  2: 'Advanced',
  3: 'Sovereign',
} as const;

export type PassportLevel = 0 | 1 | 2 | 3;
export type PassportPredicateOperator = 'gte' | 'lte';

export interface PassportLevelPolicy {
  level: PassportLevel;
  name: string;
  description: string;
  minAttestations: number;
  minPredicateCommitments: number;
  minPredicateProofs: number;
  minDistinctPredicateClaims: number;
  confidentialRequired: boolean;
  maxValidityDays: number;
}

export const PASSPORT_LEVEL_POLICIES: Record<PassportLevel, PassportLevelPolicy> = {
  0: {
    level: 0,
    name: 'Pseudonymous',
    description: 'Holder-bound DID and self-asserted claims. No issuer attestation; suitable only for pseudonymous sessions.',
    minAttestations: 0,
    minPredicateCommitments: 0,
    minPredicateProofs: 0,
    minDistinctPredicateClaims: 0,
    confidentialRequired: false,
    maxValidityDays: 365,
  },
  1: {
    level: 1,
    name: 'Verified',
    description: 'At least one trusted issuer attests the claims root; holders disclose attributes selectively.',
    minAttestations: 1,
    minPredicateCommitments: 0,
    minPredicateProofs: 0,
    minDistinctPredicateClaims: 0,
    confidentialRequired: false,
    maxValidityDays: 365,
  },
  2: {
    level: 2,
    name: 'Advanced',
    description: 'Verified claims plus issuer-bound commitments proven in range, so thresholds are checked without opening values.',
    minAttestations: 1,
    minPredicateCommitments: 1,
    minPredicateProofs: 1,
    minDistinctPredicateClaims: 1,
    confidentialRequired: false,
    maxValidityDays: 365,
  },
  3: {
    level: 3,
    name: 'Sovereign',
    description: 'Multi-issuer quorum, at least two issuer-bound predicate proofs and an Arcium-style sealed-claims reference.',
    minAttestations: 2,
    minPredicateCommitments: 2,
    minPredicateProofs: 2,
    minDistinctPredicateClaims: 2,
    confidentialRequired: true,
    maxValidityDays: 365,
  },
};

export const PASSPORT_WARNING =
  'Privacy Passport claims are only as trustworthy as the issuer keys a verifier trusts. Demo passports use public deterministic issuer keys and grant no real-world identity assurance.';

export interface PassportPredicateCommitment {
  name: string;
  commitment: string;
  bits: number;
}

export interface PassportAttestation {
  issuer: string;
  issuerPublicKey: string;
  signature: string;
}

export interface PassportSealedClaimsReference {
  algorithm: string;
  sessionId: string;
  digest: string;
  envelope?: SealedComputeEnvelope | unknown;
}

export interface PrivacyPassport {
  type: typeof PASSPORT_TYPE;
  version: typeof PASSPORT_VERSION;
  id: string;
  level: PassportLevel;
  holderDid: string;
  holderPublicKey: string;
  issuedAt: string;
  expiresAt: string;
  claimsRoot: string;
  claimNames: string[];
  predicateCommitments: PassportPredicateCommitment[];
  confidential?: PassportSealedClaimsReference;
  attestations: PassportAttestation[];
  schema: string;
  purpose?: string;
}

export interface PassportPredicateOpening {
  name: string;
  value: string;
  blinding: string;
  bits: number;
}

export interface PassportVault {
  attributes: AttributeVaultEntry[];
  predicates: PassportPredicateOpening[];
  warning: string;
}

export interface IssuedPrivacyPassport {
  passport: PrivacyPassport;
  vault: PassportVault;
  warning: string;
}

export interface PassportIssuer {
  id: string;
  privateKey: string;
}

export interface IssuePrivacyPassportInput {
  level: PassportLevel;
  holderPublicKey: string;
  holderDid?: string;
  attributes: Array<{ name: string; value: string | number | boolean }>;
  predicateAttributes?: Array<{ name: string; bits: number }>;
  issuers?: PassportIssuer[];
  schema?: string;
  purpose?: string;
  issuedAt?: string;
  expiresAt?: string;
  confidential?: PassportSealedClaimsReference;
}

export interface PassportPredicateRequest {
  claim: string;
  operator: PassportPredicateOperator;
  threshold: string | number;
}

export interface PresentedPassportPredicate {
  claim: string;
  operator: PassportPredicateOperator;
  threshold: string;
  bits: number;
  proof: RangeProof;
}

export interface PrivacyPassportPresentation {
  algorithm: typeof PASSPORT_PRESENTATION_ALGORITHM;
  version: typeof PASSPORT_PRESENTATION_VERSION;
  passport: PrivacyPassport;
  disclosed: AttributeVaultEntry[];
  predicates: PresentedPassportPredicate[];
  nonce: string;
  holderProof: KnowledgeProof;
}

export interface PresentPrivacyPassportInput {
  passport: PrivacyPassport;
  vault: PassportVault;
  holderPrivateKey: string;
  disclose: string[];
  predicates?: PassportPredicateRequest[];
  nonce: string;
}

export interface PassportVerificationOptions {
  trustedIssuers?: string[];
  expectedNonce?: string;
  requiredLevel?: PassportLevel;
  requiredPredicates?: PassportPredicateRequest[];
  now?: Date;
}

export interface PassportVerificationResult {
  valid: boolean;
  reason?: string;
  level?: PassportLevel;
  levelName?: string;
  holderDid?: string;
  disclosed?: Record<string, string>;
  predicates?: Array<{
    claim: string;
    operator: PassportPredicateOperator;
    threshold: string;
    satisfied: boolean;
  }>;
  issuers?: string[];
  confidential?: { sessionId: string; digest: string; envelopeVerified: boolean };
}

const MAX_ATTRIBUTES = 32;
const MAX_PREDICATES = 8;
const NONCE_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

function validateLevel(level: unknown): PassportLevel {
  if (level !== 0 && level !== 1 && level !== 2 && level !== 3) {
    fail('INVALID_INPUT', 'Passport level must be 0, 1, 2 or 3.');
  }
  return level;
}

function validateAttributeName(name: unknown): string {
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

function parseNonce(nonce: unknown): string {
  if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) {
    fail('INVALID_INPUT', 'Verifier nonce must be 8–128 characters of [A-Za-z0-9._:-].');
  }
  return nonce;
}

function parseThreshold(input: unknown): { value: bigint; text: string } {
  let value: bigint;
  if (typeof input === 'bigint') value = input;
  else if (typeof input === 'number' && Number.isSafeInteger(input)) value = BigInt(input);
  else if (typeof input === 'string' && /^[0-9]{1,20}$/.test(input)) value = BigInt(input);
  else fail('INVALID_INPUT', 'Predicate threshold must be a non-negative integer.');
  if (value < 0n || value > MAX_COMMITMENT_VALUE) {
    fail('INVALID_INPUT', 'Predicate threshold must be between 0 and 2^64-1.');
  }
  return { value, text: value.toString() };
}

function parseTimestamp(value: unknown, name: string): number {
  if (typeof value !== 'string') fail('INVALID_INPUT', `${name} must be an ISO timestamp.`);
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) fail('INVALID_INPUT', `${name} must be an ISO timestamp.`);
  return parsed;
}

function validateConfidentialReference(
  input: unknown,
  level: PassportLevel,
  options: { requireEnvelopeShape: boolean },
): PassportSealedClaimsReference | undefined {
  if (input === undefined) {
    if (PASSPORT_LEVEL_POLICIES[level].confidentialRequired) {
      fail('CREDENTIAL_INVALID', 'Level 3 passports require a sealed-claims reference.');
    }
    return undefined;
  }
  if (!input || typeof input !== 'object') fail('INVALID_INPUT', 'confidential must be an object.');
  const candidate = input as Partial<PassportSealedClaimsReference>;
  if (candidate.algorithm !== ARCIUM_SEAL_ALGORITHM) {
    fail('INVALID_INPUT', `confidential.algorithm must be ${ARCIUM_SEAL_ALGORITHM}.`);
  }
  if (typeof candidate.sessionId !== 'string' || !SESSION_ID_PATTERN.test(candidate.sessionId)) {
    fail('INVALID_INPUT', 'confidential.sessionId must match ^[A-Za-z0-9_-]{16,128}$.');
  }
  if (typeof candidate.digest !== 'string' || !DIGEST_PATTERN.test(candidate.digest)) {
    fail('INVALID_INPUT', 'confidential.digest must be a lowercase SHA-256 hex digest.');
  }
  if (candidate.envelope !== undefined) {
    const envelope = candidate.envelope as { policy?: { createdAt?: unknown } };
    const createdAt = envelope?.policy?.createdAt;
    const referenceTime = typeof createdAt === 'string' ? new Date(Date.parse(createdAt)) : new Date();
    const checked = verifySealedEnvelope(candidate.envelope, {
      ...(Number.isNaN(referenceTime.getTime()) ? {} : { now: referenceTime }),
    });
    if (!checked.valid || !checked.digest) {
      fail('CREDENTIAL_INVALID', checked.reason ?? 'Sealed-claims envelope is invalid.');
    }
    if (checked.digest !== candidate.digest) {
      fail('CREDENTIAL_INVALID', 'Sealed-claims envelope digest does not match the signed reference.');
    }
    if (checked.policy && checked.policy.sessionId !== candidate.sessionId) {
      fail('CREDENTIAL_INVALID', 'Sealed-claims session does not match the envelope policy.');
    }
  } else if (options.requireEnvelopeShape) {
    // A digest-only reference is allowed; it proves the claims were sealed but
    // is not independently re-openable without the envelope artifact.
  }
  return {
    algorithm: candidate.algorithm,
    sessionId: candidate.sessionId,
    digest: candidate.digest,
    ...(candidate.envelope !== undefined ? { envelope: candidate.envelope } : {}),
  };
}

interface PassportAttestationBody {
  type: typeof PASSPORT_TYPE;
  version: typeof PASSPORT_VERSION;
  id: string;
  level: PassportLevel;
  holderDid: string;
  holderPublicKey: string;
  issuedAt: string;
  expiresAt: string;
  claimsRoot: string;
  claimNames: string[];
  predicateCommitments: PassportPredicateCommitment[];
  confidential?: PassportSealedClaimsReference;
  schema: string;
  purpose?: string;
}

function attestationBody(passport: PrivacyPassport): PassportAttestationBody {
  return {
    type: passport.type,
    version: passport.version,
    id: passport.id,
    level: passport.level,
    holderDid: passport.holderDid,
    holderPublicKey: passport.holderPublicKey,
    issuedAt: passport.issuedAt,
    expiresAt: passport.expiresAt,
    claimsRoot: passport.claimsRoot,
    claimNames: passport.claimNames,
    predicateCommitments: passport.predicateCommitments,
    ...(passport.confidential ? { confidential: passport.confidential } : {}),
    schema: passport.schema,
    ...(passport.purpose ? { purpose: passport.purpose } : {}),
  };
}

function attestationPayload(passport: PrivacyPassport): string {
  return canonicalJson(attestationBody(passport));
}

function scalarBytes(value: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let copy = value;
  for (let index = 31; index >= 0; index--) {
    out[index] = Number(copy & 0xffn);
    copy >>= 8n;
  }
  return out;
}

function signPayload(payload: string, privateKey: bigint): string {
  const digest = sha256(utf8ToBytes(payload));
  const signature = secp256k1.sign(digest, scalarBytes(privateKey));
  return '0x' + signature.toCompactHex();
}

function verifyAttestationSignature(payload: string, signature: unknown, publicKeyHex: unknown): boolean {
  try {
    if (typeof signature !== 'string' || !/^0x[0-9a-fA-F]{128}$/.test(signature)) return false;
    const publicKey = parsePointHex(publicKeyHex, 'issuerPublicKey');
    const digest = sha256(utf8ToBytes(payload));
    const parsed = secp256k1.Signature.fromCompact(hexToBytes(signature));
    return secp256k1.verify(parsed.toCompactRawBytes(), digest, publicKey.toRawBytes(true));
  } catch {
    return false;
  }
}

function predicateContext(
  passportId: string,
  claim: string,
  operator: PassportPredicateOperator,
  threshold: string,
  bits: number,
  nonce: string,
): string {
  return `rivicq-protocol/privacy-passport/predicate/v1|${passportId}|${claim}|${operator}|${threshold}|${bits}|${nonce}`;
}

function presentationMessage(
  passport: PrivacyPassport,
  disclosed: AttributeVaultEntry[],
  predicates: PresentedPassportPredicate[],
  nonce: string,
): string {
  return (
    'rivicq-protocol/privacy-passport/presentation/v1|' +
    sha256Hex(canonicalJson({ passport, disclosed, predicates, nonce }))
  );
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

export function issuePrivacyPassport(input: IssuePrivacyPassportInput): IssuedPrivacyPassport {
  const level = validateLevel(input.level);
  const policy = PASSPORT_LEVEL_POLICIES[level];
  const issuedAtMs = input.issuedAt === undefined ? Date.now() : parseTimestamp(input.issuedAt, 'issuedAt');
  const issuedAt = new Date(issuedAtMs).toISOString();
  const expiresAtMs = input.expiresAt === undefined
    ? issuedAtMs + policy.maxValidityDays * 86_400_000
    : parseTimestamp(input.expiresAt, 'expiresAt');
  if (expiresAtMs <= issuedAtMs) fail('INVALID_INPUT', 'expiresAt must be after issuedAt.');
  if (expiresAtMs - issuedAtMs > policy.maxValidityDays * 86_400_000) {
    fail('INVALID_INPUT', `Level ${level} passports may be valid for at most ${policy.maxValidityDays} days.`);
  }
  const expiresAt = new Date(expiresAtMs).toISOString();

  if (!Array.isArray(input.attributes) || input.attributes.length === 0 || input.attributes.length > MAX_ATTRIBUTES) {
    fail('INVALID_INPUT', `Passports require 1–${MAX_ATTRIBUTES} attributes.`);
  }
  const names = new Set<string>();
  const entries: Array<{ name: string; value: string; salt: string }> = [];
  for (const attribute of input.attributes) {
    const name = validateAttributeName(attribute.name);
    if (names.has(name)) fail('INVALID_INPUT', 'Attribute names must be unique.');
    names.add(name);
    entries.push({ name, value: attributeValueString(attribute.value), salt: fieldToHex(randomFieldSalt()) });
  }
  const valueByName = new Map(entries.map((entry) => [entry.name, entry.value]));

  const predicateRequests = input.predicateAttributes ?? [];
  if (!Array.isArray(predicateRequests) || predicateRequests.length > MAX_PREDICATES) {
    fail('INVALID_INPUT', `At most ${MAX_PREDICATES} predicate attributes are supported.`);
  }
  const predicateNames = new Set<string>();
  const predicateCommitments: PassportPredicateCommitment[] = [];
  const predicateOpenings: PassportPredicateOpening[] = [];
  for (const request of predicateRequests) {
    const name = validateAttributeName(request.name);
    if (predicateNames.has(name)) fail('INVALID_INPUT', 'Predicate attribute names must be unique.');
    predicateNames.add(name);
    const rawValue = valueByName.get(name);
    if (rawValue === undefined) fail('INVALID_INPUT', `Predicate attribute "${name}" is not part of the passport.`);
    if (!/^[0-9]+$/.test(rawValue)) fail('INVALID_INPUT', `Predicate attribute "${name}" must be a non-negative integer.`);
    const value = BigInt(rawValue);
    if (value > MAX_COMMITMENT_VALUE) fail('INVALID_INPUT', `Predicate attribute "${name}" exceeds the commitment range.`);
    if (!Number.isInteger(request.bits) || request.bits < 1 || request.bits > MAX_RANGE_BITS) {
      fail('INVALID_INPUT', `Predicate bits for "${name}" must be between 1 and ${MAX_RANGE_BITS}.`);
    }
    if (value >= 1n << BigInt(request.bits)) {
      fail('INVALID_RANGE', `Predicate attribute "${name}" does not fit in ${request.bits} bits.`);
    }
    const blinding = scalarToHex(randomScalar());
    const commitment = createPedersenCommitment(value, blinding).commitment;
    predicateCommitments.push({ name, commitment, bits: request.bits });
    predicateOpenings.push({ name, value: rawValue, blinding, bits: request.bits });
  }
  if (predicateCommitments.length < policy.minPredicateCommitments) {
    fail(
      'INVALID_INPUT',
      `Level ${level} passports require at least ${policy.minPredicateCommitments} predicate commitments.`,
    );
  }

  const leaves = entries.map((entry) => attributeLeaf(entry.name, entry.value, entry.salt));
  const tree = PoseidonMerkleTree.fromLeaves(leaves);
  const holderPublicKey = parsePointHex(input.holderPublicKey, 'holderPublicKey');
  const holderPublicKeyHex = '0x' + bytesToHex(holderPublicKey.toRawBytes(true));
  const derivedDid = keyPairToDidKey(holderPublicKeyHex);
  if (input.holderDid !== undefined && input.holderDid !== derivedDid) {
    fail('CREDENTIAL_INVALID', 'holderDid does not match the supplied holder public key.');
  }

  const issuers = input.issuers ?? [];
  if (level === 0 && issuers.length > 0) {
    fail('INVALID_INPUT', 'Level 0 passports must not carry issuer attestations.');
  }
  if (issuers.length < policy.minAttestations) {
    fail('INVALID_INPUT', `Level ${level} passports require at least ${policy.minAttestations} issuer attestations.`);
  }
  const seenIssuerKeys = new Set<string>();
  const signers = issuers.map((issuer) => {
    if (typeof issuer.id !== 'string' || issuer.id.length === 0 || issuer.id.length > 128) {
      fail('INVALID_INPUT', 'Issuer ids must be non-empty strings of at most 128 characters.');
    }
    const privateKey = parsePrivateKeyHex(issuer.privateKey);
    const publicKey = getPublicKeyHex(privateKey);
    if (seenIssuerKeys.has(publicKey)) fail('INVALID_INPUT', 'Issuer public keys must be distinct.');
    seenIssuerKeys.add(publicKey);
    return { id: issuer.id, privateKey, publicKey };
  });

  const confidential = validateConfidentialReference(input.confidential, level, { requireEnvelopeShape: false });
  const claimNames = entries.map((entry) => entry.name);
  const schema = input.schema ?? 'rivicq.privacy-passport.v1';
  const purpose = input.purpose;
  const id =
    'pp_' +
    sha256Hex(
      canonicalJson({
        holder: holderPublicKeyHex,
        level,
        issuedAt,
        claimsRoot: tree.root,
        schema,
        predicateCommitments,
      }),
    ).slice(0, 24);

  const unsigned: Omit<PrivacyPassport, 'attestations'> = {
    type: PASSPORT_TYPE,
    version: PASSPORT_VERSION,
    id,
    level,
    holderDid: derivedDid,
    holderPublicKey: holderPublicKeyHex,
    issuedAt,
    expiresAt,
    claimsRoot: tree.root,
    claimNames,
    predicateCommitments,
    ...(confidential ? { confidential } : {}),
    schema,
    ...(purpose ? { purpose } : {}),
  };
  const payload = attestationPayload(unsigned as PrivacyPassport);
  const attestations: PassportAttestation[] = signers.map((signer) => ({
    issuer: signer.id,
    issuerPublicKey: signer.publicKey,
    signature: signPayload(payload, signer.privateKey),
  }));
  const passport: PrivacyPassport = { ...unsigned, attestations };

  const attributes: AttributeVaultEntry[] = entries.map((entry, index) => {
    const proof = tree.getProof(index);
    return {
      ...entry,
      pathElements: proof.pathElements,
      pathIndices: proof.pathIndices,
    };
  });

  return {
    passport,
    vault: {
      attributes,
      predicates: predicateOpenings,
      warning:
        'The passport vault contains attribute values, salts, Merkle paths and predicate blindings. Keep it in the holder client; never upload it wholesale.',
    },
    warning: PASSPORT_WARNING,
  };
}

export function presentPrivacyPassport(input: PresentPrivacyPassportInput): PrivacyPassportPresentation {
  const passport = input.passport;
  const level = validateLevel(passport.level);
  if (passport.type !== PASSPORT_TYPE || passport.version !== PASSPORT_VERSION) {
    fail('CREDENTIAL_INVALID', 'Unsupported passport type or version.');
  }
  const nonce = parseNonce(input.nonce);
  const holderKey = parsePrivateKeyHex(input.holderPrivateKey);
  const holderPublicKey = getPublicKeyHex(holderKey);
  if (holderPublicKey !== passport.holderPublicKey) {
    fail('CREDENTIAL_INVALID', 'Holder key does not match the passport subject.');
  }
  if (parseDidKey(passport.holderDid).publicKey !== passport.holderPublicKey) {
    fail('CREDENTIAL_INVALID', 'Passport holder DID does not bind the holder public key.');
  }
  if (!Array.isArray(input.disclose)) fail('INVALID_INPUT', 'disclose must be an array.');
  const uniqueDisclosure = new Set(input.disclose);
  if (uniqueDisclosure.size !== input.disclose.length) fail('INVALID_INPUT', 'Disclosed attributes must be unique.');
  const disclosed: AttributeVaultEntry[] = input.disclose.map((name) => {
    if (!passport.claimNames.includes(name)) {
      fail('CREDENTIAL_INVALID', `Passport does not contain attribute "${name}".`);
    }
    const entry = input.vault.attributes.find((candidate) => candidate.name === name);
    if (!entry) fail('CREDENTIAL_INVALID', `Vault is missing the opening for "${name}".`);
    return {
      name: entry.name,
      value: entry.value,
      salt: entry.salt,
      pathElements: [...entry.pathElements],
      pathIndices: [...entry.pathIndices],
    };
  });

  const predicateRequests = input.predicates ?? [];
  if (predicateRequests.length > MAX_PREDICATES) fail('INVALID_INPUT', `At most ${MAX_PREDICATES} predicates are supported.`);
  const seenPredicates = new Set<string>();
  const predicates: PresentedPassportPredicate[] = predicateRequests.map((request) => {
    const operator = request.operator;
    if (operator !== 'gte' && operator !== 'lte') fail('INVALID_INPUT', 'Predicate operator must be gte or lte.');
    const commitmentMeta = passport.predicateCommitments.find((candidate) => candidate.name === request.claim);
    if (!commitmentMeta) fail('CREDENTIAL_INVALID', `Passport has no predicate commitment for "${request.claim}".`);
    const opening = input.vault.predicates.find((candidate) => candidate.name === request.claim);
    if (!opening) fail('CREDENTIAL_INVALID', `Vault is missing the predicate opening for "${request.claim}".`);
    const threshold = parseThreshold(request.threshold);
    const value = BigInt(opening.value);
    const difference = operator === 'gte' ? value - threshold.value : threshold.value - value;
    if (difference < 0n) {
      fail('INVALID_RANGE', `Claim "${request.claim}" does not satisfy ${operator} ${threshold.text}.`);
    }
    if (difference >= 1n << BigInt(opening.bits)) {
      fail('INVALID_RANGE', `Claim "${request.claim}" is too far from the threshold for ${opening.bits}-bit proofing.`);
    }
    const key = `${request.claim}|${operator}|${threshold.text}`;
    if (seenPredicates.has(key)) fail('INVALID_INPUT', 'Predicate requests must be unique.');
    seenPredicates.add(key);
    const blinding = scalarToHex(modOrder(parseScalarHex(opening.blinding, 'blinding') * (operator === 'gte' ? 1n : -1n)));
    const context = predicateContext(passport.id, request.claim, operator, threshold.text, opening.bits, nonce);
    const proof = createRangeProof({
      value: difference,
      bits: opening.bits,
      context,
      blinding,
    });
    return {
      claim: request.claim,
      operator,
      threshold: threshold.text,
      bits: opening.bits,
      proof,
    };
  });
  if (predicates.length < PASSPORT_LEVEL_POLICIES[level].minPredicateProofs) {
    fail(
      'INVALID_INPUT',
      `Level ${level} presentations require at least ${PASSPORT_LEVEL_POLICIES[level].minPredicateProofs} predicate proofs.`,
    );
  }

  const message = presentationMessage(passport, disclosed, predicates, nonce);
  const holderProof = createKnowledgeProof(holderKey, message);
  return {
    algorithm: PASSPORT_PRESENTATION_ALGORITHM,
    version: PASSPORT_PRESENTATION_VERSION,
    passport,
    disclosed,
    predicates,
    nonce,
    holderProof,
  };
}

function structuralPassportCheck(passport: PrivacyPassport, now: Date): PassportLevel {
  if (!passport || typeof passport !== 'object') throw new Error('Passport is missing.');
  if (passport.type !== PASSPORT_TYPE) throw new Error('Unsupported passport type.');
  if (passport.version !== PASSPORT_VERSION) throw new Error('Unsupported passport version.');
  const level = validateLevel(passport.level);
  const policy = PASSPORT_LEVEL_POLICIES[level];
  if (typeof passport.id !== 'string' || !/^pp_[0-9a-f]{24}$/.test(passport.id)) throw new Error('Passport id is malformed.');
  const holderPublicKey = parsePointHex(passport.holderPublicKey, 'holderPublicKey');
  if (parseDidKey(passport.holderDid).publicKey !== pointToHex(holderPublicKey)) {
    throw new Error('Passport holder DID does not bind the holder public key.');
  }
  const issued = parseTimestamp(passport.issuedAt, 'issuedAt');
  const expires = parseTimestamp(passport.expiresAt, 'expiresAt');
  if (issued > now.getTime() + 60_000) throw new Error('Passport is not valid yet.');
  if (expires <= now.getTime()) throw new Error('Passport has expired.');
  if (expires > issued + policy.maxValidityDays * 86_400_000) throw new Error('Passport validity exceeds the level policy.');
  parseFieldHex(passport.claimsRoot, 'claimsRoot');
  if (!Array.isArray(passport.claimNames) || passport.claimNames.length === 0 || passport.claimNames.length > MAX_ATTRIBUTES) {
    throw new Error('Passport claim list is invalid.');
  }
  const uniqueNames = new Set<string>();
  for (const name of passport.claimNames) {
    if (uniqueNames.has(name)) throw new Error('Passport claim names must be unique.');
    uniqueNames.add(name);
  }
  if (typeof passport.schema !== 'string' || passport.schema.length === 0 || passport.schema.length > 80) {
    throw new Error('Passport schema is invalid.');
  }
  if (passport.purpose !== undefined && (typeof passport.purpose !== 'string' || passport.purpose.length > 128)) {
    throw new Error('Passport purpose is invalid.');
  }
  if (!Array.isArray(passport.predicateCommitments)) throw new Error('Passport predicate commitment list is invalid.');
  const predicateNames = new Set<string>();
  for (const commitment of passport.predicateCommitments) {
    if (!uniqueNames.has(commitment.name)) throw new Error(`Predicate claim "${commitment.name}" is not a passport claim.`);
    if (predicateNames.has(commitment.name)) throw new Error('Predicate commitment names must be unique.');
    predicateNames.add(commitment.name);
    parsePointHex(commitment.commitment, 'predicateCommitment');
    if (!Number.isInteger(commitment.bits) || commitment.bits < 1 || commitment.bits > MAX_RANGE_BITS) {
      throw new Error('Predicate commitment bits are invalid.');
    }
  }
  if (passport.predicateCommitments.length < policy.minPredicateCommitments) {
    throw new Error(`Level ${level} requires at least ${policy.minPredicateCommitments} predicate commitments.`);
  }
  if (!Array.isArray(passport.attestations)) throw new Error('Passport attestations are invalid.');
  if (level === 0 && passport.attestations.length > 0) throw new Error('Level 0 passports must not carry attestations.');
  if (passport.attestations.length < policy.minAttestations) {
    throw new Error(`Level ${level} requires at least ${policy.minAttestations} issuer attestations.`);
  }
  const seenIssuers = new Set<string>();
  const payload = attestationPayload(passport);
  for (const attestation of passport.attestations) {
    if (typeof attestation.issuer !== 'string' || attestation.issuer.length === 0) throw new Error('Attestation issuer id is missing.');
    const key = parsePointHex(attestation.issuerPublicKey, 'issuerPublicKey');
    const keyHex = pointToHex(key);
    if (seenIssuers.has(keyHex)) throw new Error('Duplicate issuer attestation.');
    seenIssuers.add(keyHex);
    if (!verifyAttestationSignature(payload, attestation.signature, keyHex)) {
      throw new Error('Passport issuer signature is invalid.');
    }
  }
  validateConfidentialReference(passport.confidential, level, { requireEnvelopeShape: false });
  return level;
}

export function verifyPrivacyPassportPresentation(
  input: unknown,
  options: PassportVerificationOptions = {},
): PassportVerificationResult {
  try {
    if (!input || typeof input !== 'object') throw new Error('Presentation must be an object.');
    const presentation = input as Partial<PrivacyPassportPresentation>;
    if (presentation.algorithm !== PASSPORT_PRESENTATION_ALGORITHM) throw new Error('Unsupported presentation algorithm.');
    if (presentation.version !== PASSPORT_PRESENTATION_VERSION) throw new Error('Unsupported presentation version.');
    const passport = presentation.passport as PrivacyPassport | undefined;
    if (!passport || typeof passport !== 'object') throw new Error('Passport is missing.');
    const now = options.now ?? new Date();
    const level = structuralPassportCheck(passport, now);
    const policy = PASSPORT_LEVEL_POLICIES[level];
    if (options.requiredLevel !== undefined) {
      const required = validateLevel(options.requiredLevel);
      if (level < required) throw new Error(`Passport level ${level} does not meet the required level ${required}.`);
    }
    for (const attestation of passport.attestations) {
      if (
        options.trustedIssuers &&
        !options.trustedIssuers.map((key) => key.toLowerCase()).includes(attestation.issuerPublicKey.toLowerCase())
      ) {
        throw new Error('Passport includes an attestation from an issuer this verifier does not trust.');
      }
    }
    const nonce = parseNonce(presentation.nonce);
    if (options.expectedNonce !== undefined && nonce !== options.expectedNonce) {
      throw new Error('Presentation does not bind the verifier nonce.');
    }
    const root = parseFieldHex(passport.claimsRoot, 'claimsRoot');
    if (!Array.isArray(presentation.disclosed)) throw new Error('Disclosed attributes are invalid.');
    const disclosedMap: Record<string, string> = {};
    for (const entry of presentation.disclosed) {
      if (!entry || typeof entry !== 'object') throw new Error('Disclosed attribute entry is malformed.');
      const name = validateAttributeName(entry.name);
      if (!passport.claimNames.includes(name)) throw new Error(`Attribute "${name}" is not part of the passport.`);
      if (name in disclosedMap) throw new Error('Disclosed attributes must be unique.');
      if (typeof entry.value !== 'string' || typeof entry.salt !== 'string') throw new Error('Disclosed attribute values are malformed.');
      const leaf = attributeLeaf(name, entry.value, entry.salt);
      const expectedIndex = pathIndicesToIndex(entry.pathIndices);
      const inclusion = verifyMerkleProof({
        root: fieldToHex(root),
        leaf,
        index: expectedIndex,
        pathElements: entry.pathElements,
        pathIndices: entry.pathIndices,
      });
      if (!inclusion.valid) throw new Error(`Attribute "${name}" is not included in the attested claims root.`);
      disclosedMap[name] = entry.value;
    }
    if (!Array.isArray(presentation.predicates)) throw new Error('Predicate proofs are invalid.');
    if (presentation.predicates.length > MAX_PREDICATES) throw new Error('Too many predicate proofs.');
    if (presentation.predicates.length < policy.minPredicateProofs) {
      throw new Error(`Level ${level} requires at least ${policy.minPredicateProofs} predicate proofs.`);
    }
    const predicateResults: NonNullable<PassportVerificationResult['predicates']> = [];
    const usedCommitments = new Set<string>();
    const seenPredicates = new Set<string>();
    for (const presented of presentation.predicates) {
      const operator = presented.operator;
      if (operator !== 'gte' && operator !== 'lte') throw new Error('Predicate operator is invalid.');
      const commitmentMeta = passport.predicateCommitments.find((candidate) => candidate.name === presented.claim);
      if (!commitmentMeta) throw new Error(`No attested predicate commitment for "${presented.claim}".`);
      if (usedCommitments.has(presented.claim)) throw new Error('Each predicate claim may be presented once.');
      usedCommitments.add(presented.claim);
      if (presented.bits !== commitmentMeta.bits || presented.proof.bits !== commitmentMeta.bits) {
        throw new Error('Predicate proof bits do not match the attested commitment.');
      }
      const threshold = parseThreshold(presented.threshold);
      const key = `${presented.claim}|${operator}|${threshold.text}`;
      if (seenPredicates.has(key)) throw new Error('Predicate statements must be unique.');
      seenPredicates.add(key);
      const context = predicateContext(passport.id, presented.claim, operator, threshold.text, commitmentMeta.bits, nonce);
      const range = verifyRangeProof(presented.proof, context);
      if (!range.valid) throw new Error(range.reason ?? `Predicate proof for "${presented.claim}" is invalid.`);
      const commitment = parsePointHex(commitmentMeta.commitment, 'predicateCommitment');
      const proofCommitment = parsePointHex(presented.proof.commitment, 'proof.commitment');
      const thresholdPoint = mulPoint(G, threshold.value);
      const boundOk = operator === 'gte'
        ? commitment.subtract(proofCommitment).equals(thresholdPoint)
        : commitment.add(proofCommitment).equals(thresholdPoint);
      if (!boundOk) {
        throw new Error(`Predicate proof for "${presented.claim}" is not bound to the attested commitment.`);
      }
      predicateResults.push({
        claim: presented.claim,
        operator,
        threshold: threshold.text,
        satisfied: true,
      });
    }
    if (new Set(predicateResults.map((result) => result.claim)).size < policy.minDistinctPredicateClaims) {
      throw new Error(`Level ${level} requires predicate proofs over at least ${policy.minDistinctPredicateClaims} claims.`);
    }
    if (options.requiredPredicates) {
      for (const required of options.requiredPredicates) {
        const threshold = parseThreshold(required.threshold);
        const match = predicateResults.some(
          (result) =>
            result.claim === required.claim &&
            result.operator === required.operator &&
            result.threshold === threshold.text,
        );
        if (!match) {
          throw new Error(`Required predicate ${required.claim} ${required.operator} ${threshold.text} is not satisfied.`);
        }
      }
    }
    const message = presentationMessage(passport, presentation.disclosed, presentation.predicates, nonce);
    const holderCheck = verifyKnowledgeProof(
      { publicKey: passport.holderPublicKey, message },
      presentation.holderProof,
    );
    if (!holderCheck.valid) throw new Error(holderCheck.reason ?? 'Holder proof of possession is invalid.');
    return {
      valid: true,
      level,
      levelName: PASSPORT_LEVEL_NAMES[level],
      holderDid: passport.holderDid,
      disclosed: disclosedMap,
      predicates: predicateResults,
      issuers: passport.attestations.map((attestation) => attestation.issuer),
      ...(passport.confidential
        ? {
            confidential: {
              sessionId: passport.confidential.sessionId,
              digest: passport.confidential.digest,
              envelopeVerified: passport.confidential.envelope !== undefined,
            },
          }
        : {}),
    };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Invalid passport presentation.' };
  }
}

function randomFieldSalt(): bigint {
  const salt = fieldMod(bytesToBigInt(randomBytes(32)));
  return salt === 0n ? 1n : salt;
}

export function getDemoPassportIssuers(): Array<{ issuerId: string; privateKey: string; publicKey: string }> {
  const primary = getDemoIssuer();
  const secondaryPrivateKey = scalarToHex(
    scalarFromHash(['rivicq-protocol/demo-passport-issuer-secondary/v1']),
  );
  return [
    { issuerId: primary.issuerId, privateKey: primary.privateKey, publicKey: primary.publicKey },
    {
      issuerId: 'did:demo:rivicq-passport-quorum',
      privateKey: secondaryPrivateKey,
      publicKey: getPublicKeyHex(parsePrivateKeyHex(secondaryPrivateKey)),
    },
  ];
}

export function passportLevelPolicy(level: unknown): PassportLevelPolicy {
  return PASSPORT_LEVEL_POLICIES[validateLevel(level)];
}

export function passportPresentationDigest(presentation: PrivacyPassportPresentation): string {
  return sha256Hex(
    canonicalJson({
      passport: presentation.passport,
      disclosed: presentation.disclosed,
      predicates: presentation.predicates,
      nonce: presentation.nonce,
    }),
  );
}
