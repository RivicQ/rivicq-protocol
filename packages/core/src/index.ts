export { CORE_VERSION, PROTOCOL_NAME, PROTOCOL_DOMAIN, ProtocolError } from './errors';
export type { ProtocolErrorCode } from './errors';

export {
  BN254_SCALAR_FIELD,
  BN254_BASE_FIELD,
  fieldToHex,
  parseFieldHex,
  fieldMod,
  powMod,
} from './field';

export {
  canonicalJson,
  bytesToUtf8,
  bytesToHex,
  hexToBytes,
  sha256,
  sha256Hex,
  utf8ToBytes,
  toBase64Url,
  fromBase64Url,
  randomBytes,
} from './encoding';

export { poseidon, poseidonHex, POSEIDON_DOMAIN } from './poseidon';
export { mimc7, mimc7Hex, MIMC_ROUNDS } from './mimc';
export { PoseidonMerkleTree, verifyMerkleProof } from './merkle';
export type { MerkleProof, MerkleTreeSnapshot, MerkleVerificationInput } from './merkle';

export {
  createPedersenCommitment,
  verifyPedersenCommitment,
  createPoseidonCommitment,
  verifyPoseidonCommitment,
  PEDERSEN_ALGORITHM,
  POSEIDON_COMMITMENT_ALGORITHM,
} from './commitment';
export type { PedersenCommitmentResult, PoseidonCommitmentResult } from './commitment';

export { generateKeyPair, scalarToHex, SECP256K1_ORDER, getPublicKeyHex, parsePrivateKeyHex } from './pedersen';
export {
  createKnowledgeProof,
  verifyKnowledgeProof,
  knowledgeChallenge,
  KNOWLEDGE_ALGORITHM,
  KNOWLEDGE_VERSION,
} from './knowledge';
export type { KnowledgeProof, KnowledgeStatement, KnowledgeVerificationResult } from './knowledge';

export {
  createRangeProof,
  verifyRangeProof,
  rangeProofStatement,
  RANGE_ALGORITHM,
  MAX_RANGE_BITS,
} from './range';
export type { RangeProof, RangeProofInput, BitProof, RangeVerificationResult } from './range';

export {
  generateEciesKeyPair,
  encryptEcies,
  decryptEcies,
  ECIES_ALGORITHM,
} from './ecies';
export type { ECIESEnvelope, ECIESKeyPair } from './ecies';

export {
  issueCredential,
  presentCredential,
  verifyCredentialPresentation,
  attributeLeaf,
  presentationMessage,
  getDemoIssuer,
  DEMO_ISSUER,
  CREDENTIAL_TYPE,
  PRESENTATION_ALGORITHM,
} from './credentials';
export type {
  Credential,
  IssuedCredential,
  CredentialPresentation,
  AttributeVaultEntry,
  CredentialVerificationResult,
} from './credentials';

export {
  DID_KEY_METHOD,
  DID_KEY_PREFIX,
  SECP256K1_MULTICODEC,
  keyToMultibase,
  keyPairToDidKey,
  parseDidKey,
  didKeyToPublicKeyHex,
  createDidKeyDocument,
  didWebIdentifier,
  createDidWebDocument,
  didMatchesPublicKey,
  assertDidBindsKey,
  publicKeyBytesToMultibase,
  multibaseToPublicKeyBytes,
} from './did';
export type { DidDocument, DidDocumentVerificationMethod } from './did';

export {
  BSI_PROFILE,
  BSI_DISCLAIMER,
  checkAlgorithm,
  checkBsiPolicy,
} from './bsi';
export type {
  AlgorithmInput,
  BsiCheckResult,
  BsiFinding,
  BsiStatus,
} from './bsi';

export {
  parseTonAddress,
  isTonAddress,
  tonAddressToRaw,
  rawTonAddress,
  rawTonAddressToFriendly,
  tonCrc16,
} from './ton';
export type { ParsedTonAddress } from './ton';

export {
  ARCIUM_SEAL_ALGORITHM,
  ARCIUM_SEAL_VERSION,
  ARCIUM_RECEIPT_ALGORITHM,
  ARCIUM_RECEIPT_VERSION,
  ARCIUM_SHARE_ALGORITHM,
  ARCIUM_SHARE_VERSION,
  ARCIUM_POLICY_VERSION,
  ARCIUM_PREDICATE_CONTEXT,
  ARCIUM_RESEARCH_DISCLAIMER,
  MAX_SEALED_PLAINTEXT_BYTES,
  MAX_SEAL_TTL_SECONDS,
  MIN_SEAL_TTL_SECONDS,
  MAX_SECRET_SHARES,
  sealConfidentialPayload,
  openConfidentialEnvelope,
  verifySealedEnvelope,
  createExecutionReceipt,
  verifyExecutionReceipt,
  splitConfidentialSecret,
  combineConfidentialShares,
  verifyConfidentialShare,
  deriveEciesKeyPairFromSeed,
  getDemoConfidentialEnclave,
  randomEnvelopeSessionId,
  sha256DigestOf,
} from './arcium';
export type {
  SealedEnvelopePolicy,
  SealedComputeEnvelope,
  SealConfidentialPayloadInput,
  OpenSealedEnvelopeOptions,
  OpenedSealedEnvelope,
  ExecutionReceiptBody,
  ExecutionReceipt,
  CreateExecutionReceiptInput,
  ExecutionReceiptVerification,
  ConfidentialShare,
  SplitConfidentialSecretResult,
  CombineConfidentialSharesResult,
  DemoConfidentialEnclave,
} from './arcium';

export {
  PASSPORT_TYPE,
  PASSPORT_VERSION,
  PASSPORT_PRESENTATION_ALGORITHM,
  PASSPORT_PRESENTATION_VERSION,
  PASSPORT_LEVEL_NAMES,
  PASSPORT_LEVEL_POLICIES,
  PASSPORT_WARNING,
  issuePrivacyPassport,
  presentPrivacyPassport,
  verifyPrivacyPassportPresentation,
  getDemoPassportIssuers,
  passportLevelPolicy,
  passportPresentationDigest,
} from './passport';
export type {
  PassportLevel,
  PassportPredicateOperator,
  PassportLevelPolicy,
  PassportPredicateCommitment,
  PassportAttestation,
  PassportSealedClaimsReference,
  PrivacyPassport,
  PassportPredicateOpening,
  PassportVault,
  IssuedPrivacyPassport,
  PassportIssuer,
  IssuePrivacyPassportInput,
  PassportPredicateRequest,
  PresentedPassportPredicate,
  PrivacyPassportPresentation,
  PresentPrivacyPassportInput,
  PassportVerificationOptions,
  PassportVerificationResult,
} from './passport';
