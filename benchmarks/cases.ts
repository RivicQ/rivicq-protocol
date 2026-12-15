import {
  DEMO_ISSUER,
  PoseidonMerkleTree,
  bytesToUtf8,
  createKnowledgeProof,
  createPedersenCommitment,
  createRangeProof,
  decryptEcies,
  encryptEcies,
  generateEciesKeyPair,
  generateKeyPair,
  getDemoPassportIssuers,
  issueCredential,
  issuePrivacyPassport,
  poseidonHex,
  presentCredential,
  presentPrivacyPassport,
  verifyCredentialPresentation,
  verifyKnowledgeProof,
  verifyMerkleProof,
  verifyPedersenCommitment,
  verifyPrivacyPassportPresentation,
  verifyRangeProof,
} from '../packages/core/src/index';

export interface BenchmarkCase {
  id: string;
  name: string;
  category: string;
  unit: string;
  notes: string;
  run: () => void | Promise<void>;
}

const fixedPair = generateKeyPair();
const fixedMessage = 'rivicq-benchmark-message-v1';
const fixedProof = createKnowledgeProof(fixedPair.privateKey, fixedMessage);
const fixedCommitment = createPedersenCommitment(42n);
const fixedLeaves = Array.from({ length: 64 }, (_, index) => BigInt(index + 1));
const fixedTree = PoseidonMerkleTree.fromLeaves(fixedLeaves);
const fixedMerkleProof = fixedTree.getProof(37);
const fixedRangeProof = createRangeProof({ value: 173n, bits: 8, context: 'benchmark:range:v1' });

const credentialHolder = generateKeyPair();
const fixedCredential = issueCredential({
  issuerPrivateKey: DEMO_ISSUER.privateKey,
  issuerId: DEMO_ISSUER.issuerId,
  holderPublicKey: credentialHolder.publicKey,
  attributes: [
    { name: 'country', value: 'DE' },
    { name: 'membershipTier', value: 'gold' },
    { name: 'fullName', value: 'Benchmark Subject (fictional)' },
  ],
  issuedAt: '2026-01-01T00:00:00.000Z',
});
const fixedPresentation = presentCredential({
  credential: fixedCredential.credential,
  vault: fixedCredential.vault,
  holderPrivateKey: credentialHolder.privateKey,
  disclose: ['country', 'membershipTier'],
  nonce: 'benchmark-nonce-12345678',
});

const passportHolder = generateKeyPair();
const demoPassportIssuers = getDemoPassportIssuers();
const fixedPassport = issuePrivacyPassport({
  level: 2,
  holderPublicKey: passportHolder.publicKey,
  attributes: [
    { name: 'country', value: 'DE' },
    { name: 'membershipTier', value: 'gold' },
    { name: 'age', value: '36' },
    { name: 'incomeK', value: '72' },
  ],
  predicateAttributes: [
    { name: 'age', bits: 8 },
    { name: 'incomeK', bits: 8 },
  ],
  issuers: [{ id: demoPassportIssuers[0]!.issuerId, privateKey: demoPassportIssuers[0]!.privateKey }],
  issuedAt: '2026-01-01T00:00:00.000Z',
  expiresAt: '2026-12-31T00:00:00.000Z',
});
const passportPredicates = [{ claim: 'age', operator: 'gte' as const, threshold: 18 }];
const fixedPassportPresentation = presentPrivacyPassport({
  passport: fixedPassport.passport,
  vault: fixedPassport.vault,
  holderPrivateKey: passportHolder.privateKey,
  disclose: ['country'],
  predicates: passportPredicates,
  nonce: 'benchmark-passport-nonce-1234',
});

const eciesRecipient = await generateEciesKeyPair();
const fixedEciesPlaintext = 'RivicQ benchmark payload for ECIES encryption and decryption.';
const fixedEciesAad = 'benchmark-aad';
const eciesDecryptSamples = await Promise.all(
  Array.from({ length: 64 }, () => encryptEcies(fixedEciesPlaintext, eciesRecipient.publicKeyJwk, fixedEciesAad)),
);
let eciesDecryptCursor = 0;

export const cases: BenchmarkCase[] = [
  {
    id: 'knowledge.prove',
    name: 'Schnorr proof generation',
    category: 'Proof systems',
    unit: 'proof',
    notes: 'secp256k1 + SHA-256 proof of knowledge for a fixed message.',
    run: () => {
      const proof = createKnowledgeProof(fixedPair.privateKey, fixedMessage);
      if (proof.algorithm !== fixedProof.algorithm) throw new Error('Unexpected proof algorithm.');
    },
  },
  {
    id: 'knowledge.verify',
    name: 'Schnorr proof verification',
    category: 'Proof systems',
    unit: 'verification',
    notes: 'Verification of a precomputed proof against the fixed statement.',
    run: () => {
      const result = verifyKnowledgeProof({ publicKey: fixedPair.publicKey, message: fixedMessage }, fixedProof);
      if (!result.valid) throw new Error(result.reason ?? 'Knowledge proof failed.');
    },
  },
  {
    id: 'poseidon.hash',
    name: 'Poseidon hash (2 inputs)',
    category: 'Commitments & trees',
    unit: 'hash',
    notes: 'Single BN254 Poseidon hash over two field elements.',
    run: () => {
      poseidonHex([1n, 2n]);
    },
  },
  {
    id: 'commitment.create',
    name: 'Pedersen commitment creation',
    category: 'Commitments & trees',
    unit: 'commitment',
    notes: 'Generating a fresh blind and commitment for value 42.',
    run: () => {
      const commitment = createPedersenCommitment(42n);
      if (!commitment.commitment.startsWith('0x')) throw new Error('Malformed commitment.');
    },
  },
  {
    id: 'commitment.verify',
    name: 'Pedersen commitment verification',
    category: 'Commitments & trees',
    unit: 'verification',
    notes: 'Verifying a precomputed commitment and opening.',
    run: () => {
      if (!verifyPedersenCommitment({ commitment: fixedCommitment.commitment, value: 42n, blinding: fixedCommitment.blinding }).valid) throw new Error('Commitment failed.');
    },
  },
  {
    id: 'merkle.build.64',
    name: 'Poseidon Merkle build (64 leaves)',
    category: 'Commitments & trees',
    unit: 'tree',
    notes: 'Full tree construction from 64 field leaves.',
    run: () => {
      const tree = PoseidonMerkleTree.fromLeaves(fixedLeaves);
      if (tree.root.length < 10) throw new Error('Malformed Merkle root.');
    },
  },
  {
    id: 'merkle.verify',
    name: 'Poseidon Merkle inclusion verify',
    category: 'Commitments & trees',
    unit: 'verification',
    notes: 'Inclusion proof at leaf index 37 of a 64-leaf tree.',
    run: () => {
      const result = verifyMerkleProof(fixedMerkleProof);
      if (!result.valid) throw new Error(result.reason ?? 'Merkle proof failed.');
    },
  },
  {
    id: 'range.prove.8',
    name: 'CDS94 range proof generation (8-bit)',
    category: 'Proof systems',
    unit: 'proof',
    notes: 'Bit-decomposition range proof for value 173 in an 8-bit range.',
    run: () => {
      const proof = createRangeProof({ value: 173n, bits: 8, context: 'benchmark:range:v1' });
      if (proof.bitProofs.length !== 8) throw new Error('Unexpected bit proof count.');
    },
  },
  {
    id: 'range.verify.8',
    name: 'CDS94 range proof verification (8-bit)',
    category: 'Proof systems',
    unit: 'verification',
    notes: 'Verification of a precomputed 8-bit range proof.',
    run: () => {
      const result = verifyRangeProof(fixedRangeProof, 'benchmark:range:v1');
      if (!result.valid) throw new Error(result.reason ?? 'Range proof failed.');
    },
  },
  {
    id: 'credential.issue',
    name: 'Demo credential issuance (3 claims)',
    category: 'Credentials',
    unit: 'credential',
    notes: 'Demo issuer signs a Merkleized attribute set in-process.',
    run: () => {
      const issued = issueCredential({
        issuerPrivateKey: DEMO_ISSUER.privateKey,
        issuerId: DEMO_ISSUER.issuerId,
        holderPublicKey: credentialHolder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
          { name: 'fullName', value: 'Benchmark Subject (fictional)' },
        ],
        issuedAt: '2026-01-01T00:00:00.000Z',
      });
      if (!issued.credential.signature) throw new Error('Missing signature.');
    },
  },
  {
    id: 'credential.present',
    name: 'Selective credential presentation',
    category: 'Credentials',
    unit: 'presentation',
    notes: 'Disclose 2 of 3 claims with a fresh holder Schnorr proof over the nonce.',
    run: () => {
      const presentation = presentCredential({
        credential: fixedCredential.credential,
        vault: fixedCredential.vault,
        holderPrivateKey: credentialHolder.privateKey,
        disclose: ['country', 'membershipTier'],
        nonce: 'benchmark-nonce-12345678',
      });
      if (presentation.disclosed.length !== 2) throw new Error('Unexpected disclosure count.');
    },
  },
  {
    id: 'credential.verify',
    name: 'Selective credential verification',
    category: 'Credentials',
    unit: 'verification',
    notes: 'Issuer signature, Merkle openings and holder proof with allowlisted demo issuer.',
    run: () => {
      const result = verifyCredentialPresentation(fixedPresentation, { trustedIssuers: [DEMO_ISSUER.publicKey] });
      if (!result.valid) throw new Error(result.reason ?? 'Credential failed.');
    },
  },
  {
    id: 'passport.issue.l2',
    name: 'Privacy Passport L2 issuance',
    category: 'Privacy Passport',
    unit: 'passport',
    notes: 'One demo issuer attestation plus two predicate commitments for a fixed shape.',
    run: () => {
      const issued = issuePrivacyPassport({
        level: 2,
        holderPublicKey: passportHolder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
          { name: 'age', value: '36' },
          { name: 'incomeK', value: '72' },
        ],
        predicateAttributes: [
          { name: 'age', bits: 8 },
          { name: 'incomeK', bits: 8 },
        ],
        issuers: [{ id: demoPassportIssuers[0]!.issuerId, privateKey: demoPassportIssuers[0]!.privateKey }],
        issuedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2026-12-31T00:00:00.000Z',
      });
      if (issued.passport.level !== 2) throw new Error('Unexpected passport level.');
    },
  },
  {
    id: 'passport.present.l2',
    name: 'Privacy Passport L2 presentation',
    category: 'Privacy Passport',
    unit: 'presentation',
    notes: 'Disclose country and prove age ≥ 18 without revealing age, with nonce binding.',
    run: () => {
      const presentation = presentPrivacyPassport({
        passport: fixedPassport.passport,
        vault: fixedPassport.vault,
        holderPrivateKey: passportHolder.privateKey,
        disclose: ['country'],
        predicates: passportPredicates,
        nonce: 'benchmark-passport-nonce-1234',
      });
      if (presentation.predicates.length !== 1) throw new Error('Unexpected predicate count.');
    },
  },
  {
    id: 'passport.verify.l2',
    name: 'Privacy Passport L2 verification',
    category: 'Privacy Passport',
    unit: 'verification',
    notes: 'Attestation signature, Merkle opening, range proof binding and holder proof.',
    run: () => {
      const result = verifyPrivacyPassportPresentation(fixedPassportPresentation, {
        trustedIssuers: demoPassportIssuers.map((issuer) => issuer.publicKey),
        requiredLevel: 2,
        expectedNonce: 'benchmark-passport-nonce-1234',
        requiredPredicates: passportPredicates,
      });
      if (!result.valid) throw new Error(result.reason ?? 'Passport failed.');
    },
  },
  {
    id: 'ecies.encrypt',
    name: 'ECIES P-256 encrypt',
    category: 'Confidential payloads',
    unit: 'envelope',
    notes: 'Ephemeral ECDH + HKDF-SHA-256 + AES-256-GCM with AAD.',
    run: async () => {
      const envelope = await encryptEcies(fixedEciesPlaintext, eciesRecipient.publicKeyJwk, fixedEciesAad);
      if (!envelope.ciphertext) throw new Error('Missing ciphertext.');
    },
  },
  {
    id: 'ecies.decrypt',
    name: 'ECIES P-256 decrypt',
    category: 'Confidential payloads',
    unit: 'decryption',
    notes: 'Precomputed envelopes decrypted with fixed recipient key; timing excludes encryption.',
    run: async () => {
      const envelope = eciesDecryptSamples[eciesDecryptCursor % eciesDecryptSamples.length]!;
      eciesDecryptCursor += 1;
      const plaintext = bytesToUtf8(await decryptEcies(envelope, eciesRecipient.privateKeyJwk));
      if (plaintext !== fixedEciesPlaintext) throw new Error('Unexpected plaintext.');
    },
  },
];
