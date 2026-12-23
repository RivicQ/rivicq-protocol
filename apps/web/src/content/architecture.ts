export type NodeStatus = 'implemented' | 'experimental' | 'planned' | 'legacy' | 'external';

export interface ArchitectureNode {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  status: NodeStatus;
  tech: string;
  detail: string;
  tags?: string[];
}

export interface ArchitectureEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface ArchitectureView {
  id: string;
  title: string;
  short: string;
  description: string;
  implemented: string;
  planned?: string;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
}

const statusSummary = {
  implemented: 'Implemented in this repository',
  experimental: 'Experimental — not recommended for production reliance',
  planned: 'Planned — not implemented',
  legacy: 'Legacy prototype — retained, not verified',
  external: 'External or future system boundary',
};

export { statusSummary };

export const architectureViews: ArchitectureView[] = [
  {
    id: 'protocol',
    title: 'Protocol architecture',
    short: 'Protocol',
    description:
      'The product separates the browser application, the local protocol engine, and the independent verification API. Plaintext witnesses stay in the browser; the Confidential Lab intentionally sends only an encrypted sealed payload to its local enclave simulation.',
    implemented:
      'Browser app, TypeScript protocol core, artifact serialization, versioned API, independent verifier. All in this repository.',
    planned: 'Managed witness service, organisation auth, persistent audit records.',
    nodes: [
      { id: 'ui', label: 'Browser application', sublabel: 'Next.js / React', x: 70, y: 100, status: 'implemented', tech: 'Next.js 16 App Router, TypeScript', detail: 'Proof Studio, explorers, credential workbench, Privacy Passport workbench, Confidential Lab and public playground. Runs core verification locally where useful.' },
      { id: 'core', label: 'Protocol core', sublabel: 'Local engine', x: 70, y: 270, status: 'implemented', tech: '@rivicq/protocol-core', detail: 'Poseidon Merkle trees, Schnorr proofs, Pedersen range proofs, commitments, ECIES, credentials, leveled privacy passports and a research sealed-envelope simulation. Pure TypeScript.' },
      { id: 'artifact', label: 'Public artifact', sublabel: 'JSON proof envelope', x: 310, y: 185, status: 'implemented', tech: 'Versioned JSON', detail: 'Public inputs plus proof material. Artifacts contain no private witness or blinding values. Confidential envelopes carry only ciphertext across the boundary.' },
      { id: 'gateway', label: 'API gateway', sublabel: 'Rate limit + schema', x: 550, y: 100, status: 'implemented', tech: 'Next.js Route Handlers', detail: 'Versioned /api/v1 surface with body limits, Zod validation, optional API-key/OIDC gates on external routes, shared or per-instance token buckets and witness-safe logs. Includes passport and confidential routes.' },
      { id: 'verifier', label: 'Verification service', sublabel: 'Independent engine', x: 550, y: 270, status: 'implemented', tech: 'Node.js + protocol core', detail: 'Re-parses artifacts, validates structure, recomputes challenges, verifies passport presentations and checks signed enclave receipts. It does not trust frontend results.' },
      { id: 'sdk', label: 'TypeScript SDK', sublabel: 'Typed client', x: 310, y: 380, status: 'experimental', tech: '@rivicq/protocol-sdk', detail: 'Typed client for verification, Merkle, credentials, Privacy Passports and Confidential Lab key/seal/receipt flows. Source is available; npm publication is pending release approval.' },
      { id: 'result', label: 'Verification result', sublabel: 'Valid / invalid', x: 790, y: 185, status: 'implemented', tech: 'JSON response', detail: 'Boolean result, safe failure reason, requestId, verificationMs and engine version. Passport and confidential responses include level, predicate and receipt evidence only.' },
    ],
    edges: [
      { from: 'ui', to: 'core', label: 'in-process calls' },
      { from: 'core', to: 'artifact', label: 'public output' },
      { from: 'artifact', to: 'gateway', label: 'HTTPS JSON' },
      { from: 'gateway', to: 'verifier', label: 'validated request' },
      { from: 'verifier', to: 'result', label: 'verdict' },
      { from: 'sdk', to: 'gateway', label: 'signed requests', dashed: true },
      { from: 'ui', to: 'sdk', label: 'optional integration', dashed: true },
    ],
  },
  {
    id: 'generation',
    title: 'Proof generation lifecycle',
    short: 'Generation',
    description:
      'Proof generation is a client-side pipeline. The witness is used in memory and discarded; only the public statement and proof artifact are exportable. Privacy Passport predicates follow the same model. Confidential envelopes are the deliberate exception: only ciphertext crosses the boundary.',
    implemented: 'Every stage of this lifecycle is implemented for Schnorr, range, commitment, Merkle and passport predicate artifacts.',
    nodes: [
      { id: 'statement', label: 'Statement', sublabel: 'Formal claim', x: 60, y: 90, status: 'implemented', tech: 'Typed schema', detail: 'A precise statement such as “I know x such that X = x·G for message m”. Vague real-world claims are deliberately out of scope.' },
      { id: 'inputs', label: 'Input separation', sublabel: 'Public vs private', x: 280, y: 90, status: 'implemented', tech: 'UI + core types', detail: 'Public inputs are shown and exported. Private witness fields are held in component memory, never logged, never sent to the API, never put in localStorage.' },
      { id: 'compute', label: 'Proof computation', sublabel: 'Fiat–Shamir', x: 500, y: 90, status: 'implemented', tech: 'noble + Poseidon', detail: 'Randomness from the platform CSPRNG. Challenge derived from domain-separated SHA-256. Deterministic verification, probabilistic generation.' },
      { id: 'assemble', label: 'Artifact assembly', sublabel: 'Public envelope', x: 720, y: 90, status: 'implemented', tech: 'Versioned JSON', detail: 'The artifact binds algorithm, version, public inputs and proof material. The embedded challenge is informational; verifiers always recompute it.' },
      { id: 'verify', label: 'Local self-check', sublabel: 'Immediate verify', x: 500, y: 280, status: 'implemented', tech: 'Protocol core', detail: 'The generated artifact is immediately verified with the same strict verifier used by the API. Failure is surfaced, never masked.' },
      { id: 'export', label: 'Export / verify', sublabel: 'Independent', x: 720, y: 280, status: 'implemented', tech: 'API / download', detail: 'Artifacts can be copied, downloaded, and verified by an independent party through the API or SDK.' },
      { id: 'witness', label: 'Private witness', sublabel: 'Never exported', x: 60, y: 280, status: 'external', tech: 'Browser memory only', detail: 'Values, blindings, private keys and credential vaults remain in memory. The product has no plaintext witness upload endpoint. Confidential Lab encrypts a sealed payload to the enclave as an explicit, documented exception.' },
    ],
    edges: [
      { from: 'statement', to: 'inputs' },
      { from: 'inputs', to: 'compute', label: 'witness in memory' },
      { from: 'compute', to: 'assemble' },
      { from: 'assemble', to: 'verify' },
      { from: 'verify', to: 'export' },
      { from: 'inputs', to: 'witness', label: 'sealed', dashed: true },
      { from: 'witness', to: 'verify', label: 'no egress', dashed: true },
    ],
  },
  {
    id: 'verification',
    title: 'Proof verification lifecycle',
    short: 'Verification',
    description:
      'Verification is independent of the frontend that generated the artifact. The verifier re-validates encodings, public-input binding, challenges and algebraic equations.',
    implemented: 'All steps implemented, including negative paths and malformed-input rejection.',
    nodes: [
      { id: 'load', label: 'Load artifact', sublabel: 'Public JSON', x: 60, y: 95, status: 'implemented', tech: 'API / Studio', detail: 'Artifacts can be loaded as demonstration samples or pasted from another party.' },
      { id: 'schema', label: 'Schema validation', sublabel: 'Bounds + types', x: 275, y: 95, status: 'implemented', tech: 'Zod', detail: 'Body size, field types, array lengths and numeric bounds are enforced before cryptography runs. Validation errors never echo witness values.' },
      { id: 'parse', label: 'Canonical parse', sublabel: 'Points + scalars', x: 490, y: 95, status: 'implemented', tech: 'Strict parsers', detail: 'Compressed secp256k1 points must be on-curve; scalars must be canonical; field elements must be below the BN254 modulus.' },
      { id: 'equation', label: 'Algebraic checks', sublabel: 'Recompute challenge', x: 705, y: 95, status: 'implemented', tech: 'Protocol verifier', detail: 'The verifier recomputes the Fiat–Shamir challenge and checks the proof equation or Merkle root. Embedded challenges are never trusted.' },
      { id: 'verdict', label: 'Verdict', sublabel: 'Valid / invalid', x: 705, y: 285, status: 'implemented', tech: 'JSON', detail: 'Safe reason codes with requestId and measured duration. Public results only.' },
      { id: 'metadata', label: 'Verification metadata', sublabel: 'Engine version', x: 490, y: 285, status: 'implemented', tech: 'Response envelope', detail: 'Algorithm identifier, engine version, requestId and measured verification time. No production benchmarks are implied.' },
      { id: 'negative', label: 'Negative tests', sublabel: 'Tamper rejection', x: 275, y: 285, status: 'implemented', tech: 'Automated suite', detail: 'Modified messages, keys, bit commitments, range responses, roots, paths, nonces and signatures are all covered by tests and UI tamper controls.' },
    ],
    edges: [
      { from: 'load', to: 'schema' },
      { from: 'schema', to: 'parse' },
      { from: 'parse', to: 'equation' },
      { from: 'equation', to: 'verdict' },
      { from: 'verdict', to: 'metadata' },
      { from: 'metadata', to: 'negative', dashed: true },
    ],
  },
  {
    id: 'primitives',
    title: 'Cryptographic primitive architecture',
    short: 'Primitives',
    description:
      'Primitives are composed deliberately. Hashes commit and bind; groups support proofs; symmetric encryption protects payloads. No primitive is described as secure merely because it exists.',
    implemented: 'Implemented primitives are exercised by unit and negative tests. MiMC is research-only.',
    nodes: [
      { id: 'poseidon', label: 'Poseidon', sublabel: 'BN254 field', x: 60, y: 90, status: 'implemented', tech: 'poseidon-lite (circomlib constants)', detail: 'Used for Merkle internal nodes and attribute leaves. Assumed collision resistant under the BN254 scalar field setting.' },
      { id: 'secp', label: 'secp256k1 group', sublabel: 'Classical EC', x: 280, y: 90, status: 'implemented', tech: '@noble/curves', detail: 'Group operations for Schnorr, Pedersen commitments and ECDSA signatures. Not post-quantum secure.' },
      { id: 'sha', label: 'SHA-256', sublabel: 'Fiat–Shamir', x: 500, y: 90, status: 'implemented', tech: '@noble/hashes', detail: 'Domain-separated challenge derivation and artifact digests. Modelled as a random oracle for NIZK arguments.' },
      { id: 'pedersen', label: 'Pedersen commitments', sublabel: 'Hiding + binding', x: 60, y: 280, status: 'implemented', tech: 'G, H = hash-to-curve', detail: 'C = v·G + r·H with an independently derived H whose discrete log is not known to RivicQ.' },
      { id: 'schnorr', label: 'Schnorr proof', sublabel: 'Knowledge of x', x: 280, y: 280, status: 'implemented', tech: 'Sigma + Fiat–Shamir', detail: 'Proves knowledge of the discrete log behind a public key for a message. Rejects substituted keys, messages and responses.' },
      { id: 'orproof', label: 'CDS94 OR proof', sublabel: 'Range decomposition', x: 500, y: 280, status: 'implemented', tech: 'Bit proofs', detail: 'Each committed bit is proven to be 0 or 1 without revealing which branch is real; weighted commitments reconstruct the total.' },
      { id: 'mimc', label: 'MiMC-7-style', sublabel: 'Research', x: 720, y: 90, status: 'experimental', tech: 'RivicQ constants', detail: 'A 91-round permutation with SHA-256-derived constants. Not circomlib-compatible, not used in any proof, provided for research comparison only.' },
      { id: 'ecies', label: 'ECIES', sublabel: 'P-256 + AES-GCM', x: 720, y: 280, status: 'implemented', tech: 'WebCrypto', detail: 'Ephemeral ECDH, HKDF-SHA-256, AES-256-GCM with AAD binding. Encryption, not a zero-knowledge proof.' },
    ],
    edges: [
      { from: 'secp', to: 'schnorr', label: 'group ops' },
      { from: 'sha', to: 'schnorr', label: 'challenge' },
      { from: 'pedersen', to: 'orproof', label: 'commitments' },
      { from: 'sha', to: 'orproof', label: 'challenge' },
      { from: 'poseidon', to: 'orproof', label: 'independent hash', dashed: true },
      { from: 'secp', to: 'ecies', dashed: true },
      { from: 'mimc', to: 'poseidon', label: 'NOT a substitute', dashed: true },
    ],
  },
  {
    id: 'merkle',
    title: 'Merkle tree architecture',
    short: 'Merkle',
    description:
      'Records are committed as field-element leaves and combined pairwise with Poseidon. A root commits to the whole set; inclusion paths prove one leaf; tampering breaks the path.',
    implemented: 'Construction, inclusion proofs, multi-depth support, snapshot visualisation and tamper rejection are implemented and tested.',
    planned: 'Larger depth limits and sparse-tree indexing for production datasets.',
    nodes: [
      { id: 'dataset', label: 'Synthetic dataset', sublabel: 'Demo records', x: 55, y: 95, status: 'implemented', tech: 'UI-provided labels', detail: 'Playground leaves are derived deterministically from synthetic labels. No personal data is required or accepted by the demo.' },
      { id: 'leaf', label: 'Leaf hashing', sublabel: 'Field element', x: 270, y: 95, status: 'implemented', tech: 'SHA-256 → BN254', detail: 'Demo labels are hashed and reduced into the BN254 scalar field to form leaves. The core accepts canonical field elements.' },
      { id: 'tree', label: 'Poseidon tree', sublabel: 'Pairwise hash', x: 485, y: 95, status: 'implemented', tech: 'poseidon2', detail: 'Internal nodes are poseidon2(left, right). The tree is padded to a power of two with zero leaves.' },
      { id: 'root', label: 'Root commitment', sublabel: 'Public value', x: 700, y: 95, status: 'implemented', tech: '0x field hex', detail: 'A single public commitment to every leaf. Root binding is what verifiers anchor to.' },
      { id: 'proof', label: 'Inclusion proof', sublabel: 'Siblings + indices', x: 485, y: 285, status: 'implemented', tech: 'Path elements', detail: 'The proof carries sibling hashes and the left/right position at each level. Index consistency is enforced by the verifier.' },
      { id: 'verify', label: 'Path verification', sublabel: 'Recompute root', x: 700, y: 285, status: 'implemented', tech: 'Protocol core', detail: 'Recomputes the path with Poseidon and compares with the root. Runtime is O(depth); no witness beyond the leaf is needed.' },
      { id: 'tamper', label: 'Tamper detection', sublabel: 'Leaf / root swap', x: 270, y: 285, status: 'implemented', tech: 'Negative tests', detail: 'Changing a leaf, sibling, index or root produces a different computed root and a failed verification.' },
    ],
    edges: [
      { from: 'dataset', to: 'leaf' },
      { from: 'leaf', to: 'tree' },
      { from: 'tree', to: 'root' },
      { from: 'tree', to: 'proof', label: 'per leaf' },
      { from: 'proof', to: 'verify' },
      { from: 'root', to: 'verify', label: 'anchor' },
      { from: 'tamper', to: 'verify', label: 'must fail', dashed: true },
    ],
  },
  {
    id: 'identity',
    title: 'Identity verification workflow',
    short: 'Identity',
    description:
      'Credentials are issuer-signed commitments to attributes. Holders reveal only selected attributes and prove possession of the bound holder key for a verifier nonce. Trust is rooted in the issuer, not in RivicQ.',
    implemented: 'Demo issuance, Merkleized selective disclosure, Schnorr holder proof and verifier nonce binding.',
    planned: 'Standards-aligned credential formats, issuer registries, revocation, real identity proofing.',
    nodes: [
      { id: 'issuer', label: 'Credential issuer', sublabel: 'DEMO key', x: 55, y: 95, status: 'experimental', tech: 'ECDSA secp256k1', detail: 'The bundled issuer is a public deterministic demo key. It demonstrates signatures and selective disclosure but confers no real identity assurance.' },
      { id: 'attrs', label: 'Attribute commitments', sublabel: 'Merkle root', x: 270, y: 95, status: 'implemented', tech: 'Poseidon leaves', detail: 'Each attribute name/value/salt becomes a leaf. Only the root is placed in the signed credential.' },
      { id: 'credential', label: 'Signed credential', sublabel: 'Issuer signature', x: 485, y: 95, status: 'implemented', tech: 'Canonical JSON', detail: 'The issuer signs the credential metadata, holder public key, holder DID and attributes root. Attribute values remain in the holder vault.' },
      { id: 'vault', label: 'Holder vault', sublabel: 'Private witness', x: 270, y: 285, status: 'experimental', tech: 'In-memory', detail: 'Values, salts and inclusion paths stay with the holder. The API endpoint that issues demo credentials returns the vault once; it is never logged or stored server-side.' },
      { id: 'presentation', label: 'Presentation', sublabel: 'Selective disclosure', x: 485, y: 285, status: 'implemented', tech: 'Merkle openings', detail: 'Selected openings plus a Schnorr proof of possession of the holder key, bound to the credential digest, holder DID and verifier nonce.' },
      { id: 'verifier', label: 'Credential verifier', sublabel: 'Trust policy', x: 700, y: 285, status: 'implemented', tech: 'Allowlist', detail: 'Checks issuer signature against configured issuer keys, inclusion paths against the signed root, holder proof, and nonce binding. The default API trust policy accepts only the demo issuer.' },
      { id: 'realworld', label: 'Real-world identity', sublabel: 'Out of scope', x: 700, y: 95, status: 'planned', tech: 'External QTSP only', detail: 'No KYC, government identity source, liveness or revocation exists. eIDAS can be proxied to a configured QTSP service, but RivicQ does not certify or locally validate eIDAS signatures.' },
    ],
    edges: [
      { from: 'attrs', to: 'credential' },
      { from: 'issuer', to: 'credential', label: 'signs' },
      { from: 'credential', to: 'vault', label: 'delivered once' },
      { from: 'vault', to: 'presentation' },
      { from: 'presentation', to: 'verifier' },
      { from: 'credential', to: 'verifier', label: 'signed root' },
      { from: 'realworld', to: 'issuer', label: 'not provided', dashed: true },
    ],
  },
  {
    id: 'privacy',
    title: 'Data privacy flow',
    short: 'Data privacy',
    description:
      'The product is designed around data minimisation: private inputs stay in the browser, public artifacts carry only what verification requires, and the API stores nothing. Confidential Lab is an explicit encrypted-envelope exception evaluated inside a local research enclave.',
    implemented: 'No plaintext witness upload, no analytics, no persistence, witness-safe logging, per-instance sealed-envelope replay cache.',
    nodes: [
      { id: 'witness', label: 'Private witness', sublabel: 'Browser memory', x: 60, y: 95, status: 'implemented', tech: 'React state', detail: 'Values, blindings, private keys and credential vaults. Explicitly excluded from API payloads, logs, analytics and storage. Only the encrypted sealed envelope crosses the network in Confidential Lab.' },
      { id: 'public', label: 'Public artifact', sublabel: 'Minimum disclosure', x: 280, y: 95, status: 'implemented', tech: 'JSON', detail: 'The statement, public inputs, commitments and proof. For passports this is a presentation with selected openings and bound predicate proofs.' },
      { id: 'api', label: 'Verification API', sublabel: 'Stateless', x: 500, y: 95, status: 'implemented', tech: 'Route handlers', detail: 'Validates and verifies artifacts. No database archive or user accounts. The sealed-envelope replay cache is in memory and resets per instance.' },
      { id: 'logs', label: 'Structured logs', sublabel: 'No bodies', x: 720, y: 95, status: 'implemented', tech: 'JSON logger', detail: 'Method, path, status, duration and requestId only. Sensitive field names are redacted defensively; request bodies are never logged.' },
      { id: 'analytics', label: 'Third-party analytics', sublabel: 'Absent', x: 500, y: 285, status: 'external', tech: 'None', detail: 'No advertising, session-replay or analytics scripts are included. Local session counters never leave the browser.' },
      { id: 'storage', label: 'Persistence', sublabel: 'Absent', x: 720, y: 285, status: 'external', tech: 'None', detail: 'The v0.2.0-pilot.1 API does not persist requests or artifacts. Deployment operators must keep it that way or disclose changes.' },
      { id: 'wallets', label: 'Production secrets', sublabel: 'Out of scope', x: 280, y: 285, status: 'planned', tech: 'HSM plan', detail: 'No production issuer key or API secret is embedded in the browser. The demo issuer key is public by design.' },
    ],
    edges: [
      { from: 'witness', to: 'public', label: 'proof only' },
      { from: 'public', to: 'api' },
      { from: 'api', to: 'logs', label: 'metadata only' },
      { from: 'witness', to: 'api', label: 'blocked', dashed: true },
      { from: 'witness', to: 'analytics', label: 'blocked', dashed: true },
      { from: 'public', to: 'storage', label: 'not persisted', dashed: true },
    ],
  },
  {
    id: 'confidential',
    title: 'Confidential compute lab',
    short: 'Confidential',
    description:
      'An Arcium-style research simulation. The browser seals a predicate payload to the demo enclave key; the server-side simulation opens it, evaluates the claim, signs a receipt and rejects replayed envelopes per instance. This is not the Arcium network, MPC or hardware attestation.',
    implemented: 'Sealed envelopes with AAD, digest and TTL binding, local enclave simulation, signed execution receipts, receipt API verification and per-instance replay rejection.',
    planned: 'Arcium network or MPC execution, hardware attestation, operator-custodied enclave keys, shared replay store and persisted receipts.',
    nodes: [
      { id: 'lab', label: 'Confidential Lab', sublabel: 'Next.js workbench', x: 55, y: 95, status: 'implemented', tech: 'React + WebCrypto', detail: 'Seals a predicate payload, submits the envelope, displays the verdict and signed receipt, and verifies the receipt through the API.' },
      { id: 'sealed', label: 'Sealed payload', sublabel: 'Ciphertext only', x: 270, y: 95, status: 'implemented', tech: 'ECIES P-256 + AES-GCM', detail: 'Payload encrypted to the enclave public key with AAD binding context, policy, purpose and TTL. Plaintext never leaves the browser.' },
      { id: 'gateway', label: 'Confidential API', sublabel: '/api/v1/confidential', x: 485, y: 95, status: 'implemented', tech: 'Route handlers + Zod', detail: 'Publishes the demo enclave key, validates and opens sealed envelopes, and verifies signed receipts. Body size and schema are bounded.' },
      { id: 'enclave', label: 'Enclave simulation', sublabel: 'Demo key', x: 700, y: 95, status: 'experimental', tech: 'Local research code', detail: 'Opens the envelope inside the server boundary, evaluates the sealed predicate and signs the result. The demo key is public and deterministic; there is no hardware isolation or remote attestation.' },
      { id: 'replay', label: 'Replay cache', sublabel: 'Per instance', x: 270, y: 300, status: 'experimental', tech: 'In-memory sessions', detail: 'Claims each envelope session once. The cache is process-local, so replicas do not share replay state and a restart clears it.' },
      { id: 'receipt', label: 'Signed receipt', sublabel: 'Enclave verdict', x: 485, y: 300, status: 'implemented', tech: 'ECDSA secp256k1', detail: 'Binds receipt, session, envelope digest, request digest, operation, verdict, result, enclave and policy version. Receipt result data is bounded.' },
      { id: 'verify', label: 'Receipt verifier', sublabel: 'API check', x: 700, y: 300, status: 'implemented', tech: 'Strict signature check', detail: 'Re-parses the receipt, checks the expected signer, validates every field and verifies the ECDSA signature. Returns safe failure reasons only.' },
    ],
    edges: [
      { from: 'lab', to: 'sealed', label: 'encrypt' },
      { from: 'sealed', to: 'gateway', label: 'envelope' },
      { from: 'gateway', to: 'enclave', label: 'open' },
      { from: 'gateway', to: 'replay', label: 'claim session', dashed: true },
      { from: 'enclave', to: 'receipt', label: 'sign' },
      { from: 'receipt', to: 'verify', label: 'receipt JSON' },
    ],
  },
  {
    id: 'passport',
    title: 'Privacy Passport lifecycle',
    short: 'Passport',
    description:
      'Leveled digital privacy passports combine issuer attestations, Merkleized attribute commitments, holder proofs and optional confidential sealed-claims references. Level 3 requires two distinct demo issuers, two bound predicate proofs over distinct claims and a sealed reference.',
    implemented: 'Level 0–3 issuance and verification, demo issuer quorum, selective disclosure, nonce-bound Schnorr holder proof, issuer-bound range predicates, L3 sealed reference and tamper rejection.',
    planned: 'Production issuer onboarding, HSM key custody, revocation and expiry policy, shared replay and privacy-reviewed audit records.',
    nodes: [
      { id: 'holder', label: 'Holder browser', sublabel: 'Key + vault', x: 55, y: 95, status: 'external', tech: 'secp256k1 keypair', detail: 'Generates a holder key, receives the demo vault once and creates presentations locally. No holder account or server-side vault is stored.' },
      { id: 'issuer', label: 'Demo issuers', sublabel: '1 or 2 keys', x: 270, y: 95, status: 'experimental', tech: 'ECDSA secp256k1', detail: 'Levels 1–2 use one trusted issuer; level 3 requires two distinct issuer identities. All bundled keys are public and deterministic, so trust is demo-only.' },
      { id: 'passport', label: 'Privacy Passport', sublabel: 'Level 0–3', x: 485, y: 95, status: 'implemented', tech: 'Signed canonical JSON', detail: 'Contains holder DID and public key, claim names, Merkle claims root, predicate commitments, attestations, validity and an optional L3 sealed-claims reference.' },
      { id: 'sealed', label: 'Sealed claims', sublabel: 'L3 reference', x: 700, y: 95, status: 'experimental', tech: 'Confidential envelope', detail: 'L3 embeds an Arcium-style sealed envelope. Passport verification checks structure and presence only; it does not decrypt the envelope or evaluate its expiry.' },
      { id: 'vault', label: 'Holder vault', sublabel: 'Private witness', x: 270, y: 300, status: 'experimental', tech: 'In-memory', detail: 'Attribute values, salts, inclusion paths and predicate blindings. Returned once by demo issuance; never logged or stored server-side.' },
      { id: 'present', label: 'Presentation', sublabel: 'Minimum disclosure', x: 485, y: 300, status: 'implemented', tech: 'Merkle + Schnorr + range', detail: 'Selected attribute openings, issuer-bound predicate proofs, holder key proof and verifier nonce. Predicates fail closed when a commitment or threshold is substituted.' },
      { id: 'verifier', label: 'Passport verifier', sublabel: 'Level policy', x: 700, y: 300, status: 'implemented', tech: 'Allowlist + rules', detail: 'Checks issuer quorum, signatures, openings, nonce binding, predicate count and distinct claims, required level, validity and the L3 reference. Returns safe reasons only.' },
    ],
    edges: [
      { from: 'holder', to: 'issuer', label: 'request' },
      { from: 'issuer', to: 'passport', label: 'attestations' },
      { from: 'passport', to: 'sealed', label: 'L3 reference', dashed: true },
      { from: 'passport', to: 'vault', label: 'vault once' },
      { from: 'vault', to: 'present', label: 'openings' },
      { from: 'present', to: 'verifier', label: 'nonce-bound proof' },
    ],
  },
  {
    id: 'integration',
    title: 'Application integration architecture',
    short: 'Integration',
    description:
      'Integrators generate artifacts in a trusted client or backend, transport them to the verifier, and act on the signed result. Keys and issuer operations are separate concerns.',
    implemented: 'SDK client, versioned API, rate limiting, error taxonomy, engine versioning.',
    planned: 'OAuth/API-key auth, webhook delivery, issuer HSM integration, multi-tenant policy.',
    nodes: [
      { id: 'app', label: 'Your application', sublabel: 'Client or backend', x: 55, y: 95, status: 'external', tech: 'Any runtime', detail: 'The integrating system. It must decide what the verified statement means operationally.' },
      { id: 'sdk', label: 'RivicQ SDK', sublabel: 'Typed client', x: 270, y: 95, status: 'experimental', tech: '@rivicq/protocol-sdk', detail: 'Exposes health, protocol info, verification, Merkle, credentials, Privacy Passport issue/verify and Confidential key/envelope/receipt methods plus standards and TON observation.' },
      { id: 'gateway', label: 'API gateway', sublabel: 'Versioned', x: 485, y: 95, status: 'implemented', tech: '/api/v1', detail: 'Versioned contract. Breaking changes require a new major API version.' },
      { id: 'rl', label: 'Rate limit', sublabel: 'Shared optional', x: 700, y: 95, status: 'implemented', tech: 'Redis/Valkey or memory', detail: '60 requests/minute default per hashed client key. Redis/Valkey coordinates replicas; without it limits are per process. Workers use edge limits.' },
      { id: 'verifier', label: 'Verifier', sublabel: 'Engine', x: 485, y: 285, status: 'implemented', tech: 'protocol core', detail: 'Strict verification with safe error mapping.' },
      { id: 'auth', label: 'Auth policy', sublabel: 'External routes', x: 700, y: 285, status: 'experimental', tech: 'API key / OIDC', detail: 'eIDAS and TON routes can require API-key or Keycloak OIDC auth. Core demo endpoints remain public; RBAC and tenant isolation are roadmap items.' },
      { id: 'issuerhsm', label: 'Issuer HSM', sublabel: 'Future', x: 55, y: 285, status: 'planned', tech: 'KMS / HSM', detail: 'Real credential issuance requires managed keys, access control, audit trails and revocation.' },
      { id: 'hooks', label: 'Webhooks', sublabel: 'Future', x: 270, y: 285, status: 'planned', tech: 'Roadmap', detail: 'Verification event delivery is planned, not implemented.' },
    ],
    edges: [
      { from: 'app', to: 'sdk' },
      { from: 'sdk', to: 'gateway' },
      { from: 'gateway', to: 'rl' },
      { from: 'rl', to: 'verifier' },
      { from: 'verifier', to: 'app', label: 'result', dashed: true },
      { from: 'issuerhsm', to: 'app', label: 'future issuance', dashed: true },
      { from: 'hooks', to: 'app', label: 'future events', dashed: true },
    ],
  },
  {
    id: 'deployment',
    title: 'Deployment architecture',
    short: 'Deployment',
    description:
      'The protocol product deploys independently of RivicQ CSPM and EaaS. The web application and verification API can run as one Next.js service or split behind a gateway.',
    implemented: 'Container/UBI builds, Next.js production server, health endpoint, CSP/HSTS, Keycloak/Vault/OSSM/Kyverno manifests, cosign/SBOM/provenance pipeline, CI verification, OpenNext Cloudflare build and Wrangler dry-run.',
    planned: 'Live staging/production deployment, applied WAF/edge rules, monitoring dashboards and operational sign-off.',
    nodes: [
      { id: 'user', label: 'User browser', sublabel: 'Public demo', x: 55, y: 95, status: 'external', tech: 'Any modern browser', detail: 'No registration. The playground runs the real engine locally and calls the public verifier. Passport and Confidential workbenches run in the same browser boundary.' },
      { id: 'web', label: 'Web application', sublabel: 'Next.js', x: 270, y: 95, status: 'implemented', tech: 'Node 22 container / Cloudflare Workers', detail: 'Serves the product UI, documentation, Passport and Confidential workbenches. Deployable to a Node container, Vercel or Cloudflare Workers via OpenNext. Cloudflare build and dry-run pass; live deploy awaits credentials.' },
      { id: 'api', label: 'Verification API', sublabel: '/api/v1', x: 485, y: 95, status: 'implemented', tech: 'Same or split service', detail: 'For v0.2.0-pilot.1 the API routes ship with the web app, including passport and confidential endpoints. A split deployment is supported by the SDK via baseUrl.' },
      { id: 'engine', label: 'Protocol engine', sublabel: 'In-process library', x: 700, y: 95, status: 'implemented', tech: 'protocol core', detail: 'No external cryptographic microservice. Reduces attack surface and keeps witnesses local.' },
      { id: 'obs', label: 'Observability', sublabel: 'Structured logs', x: 270, y: 285, status: 'implemented', tech: 'stdout JSON', detail: 'Request IDs, status, duration. Provider log drains and alerting must be configured per environment.' },
      { id: 'cicd', label: 'CI/CD', sublabel: 'Tests + build', x: 485, y: 285, status: 'experimental', tech: 'GitHub Actions + OpenNext', detail: 'Typecheck, 106 tests, lint, production build, GitHub Pages docs build and OpenNext Cloudflare build pass. Trivy, CodeQL, Gitleaks, SBOM, keyless cosign, provenance and manual Cloudflare deploy/cd workflows are wired. Live deployment awaits credentials.' },
      { id: 'isolated', label: 'CSPM / EaaS', sublabel: 'Separate products', x: 700, y: 285, status: 'external', tech: 'Do not co-deploy', detail: 'RivicQ Protocol must remain separate from the CSPM and EaaS products, including credentials, data stores and dashboards.' },
      { id: 'secrets', label: 'Secrets & TLS', sublabel: 'Vault / platform', x: 55, y: 285, status: 'experimental', tech: 'TLS + env / Vault/ESO', detail: 'TLS terminates at the platform or OpenShift Route. Vault/External Secrets manifests are provided; production issuer keys and rotation remain roadmap items.' },
    ],
    edges: [
      { from: 'user', to: 'web' },
      { from: 'web', to: 'api' },
      { from: 'api', to: 'engine' },
      { from: 'engine', to: 'obs', dashed: true },
      { from: 'cicd', to: 'web', label: 'deploys', dashed: true },
      { from: 'isolated', to: 'api', label: 'no shared data', dashed: true },
      { from: 'secrets', to: 'web', label: 'future', dashed: true },
    ],
  },
  {
    id: 'standards',
    title: 'Standards & Web3 interop',
    short: 'Standards',
    description:
      'DID derivation and credential binding run locally. eIDAS and TON are external-service boundaries with explicit configuration and refusal when unconfigured.',
    implemented: 'did:key and holder DID binding, DID documents, BSI policy checker, TON address validation, read-only account observation, Cloudflare build.',
    planned: 'DID resolution hosting, TON Connect proof verification, QTSP trust-list operations, production compliance assessment.',
    nodes: [
      { id: 'did', label: 'did:key engine', sublabel: 'secp256k1', x: 60, y: 90, status: 'implemented', tech: 'multicodec + base58btc', detail: 'Derives, parses and resolves did:key values and constructs W3C DID documents for did:key and did:web identifiers.' },
      { id: 'cred', label: 'Credential binding', sublabel: 'holderDid', x: 300, y: 90, status: 'implemented', tech: 'Signed canonical JSON', detail: 'holderDid is derived from the holder key, included in the issuer signature and checked during presentation verification.' },
      { id: 'bsi', label: 'BSI policy checker', sublabel: 'TR-02102 mapping', x: 540, y: 90, status: 'experimental', tech: 'Policy table', detail: 'Maps algorithm names and key sizes to recommended, acceptable, warning, forbidden or unknown. Not a certification.' },
      { id: 'tonparse', label: 'TON address parser', sublabel: 'Local validation', x: 780, y: 90, status: 'implemented', tech: 'CRC16 + base64url', detail: 'Validates friendly and raw addresses, workchain, bounceable/testnet flags and checksum before any network call.' },
      { id: 'eidas', label: 'eIDAS / QTSP', sublabel: 'External validation', x: 60, y: 280, status: 'external', tech: 'Configured proxy', detail: 'Forwards documents and signatures to a QTSP service. Returns 503 when unconfigured and never claims local eIDAS validation.' },
      { id: 'tonapi', label: 'TON data source', sublabel: 'Public API', x: 300, y: 280, status: 'external', tech: 'Toncenter v3', detail: 'Observes account state and optional Notcoin jetton balances. Public, rate-limited and outside any SLA.' },
      { id: 'notcoin', label: 'Notcoin observation', sublabel: 'Config-gated', x: 540, y: 280, status: 'experimental', tech: 'Jetton master env', detail: 'Returns balance in jetton base units when configured. No claim flow, no ownership proof and no payment capability.' },
      { id: 'cf', label: 'Cloudflare Worker', sublabel: 'OpenNext build', x: 780, y: 280, status: 'experimental', tech: '@opennextjs/cloudflare', detail: 'Build passes locally; deployment is not executed. Per-isolate limits require Cloudflare edge rules for production; Redis is a Node/OpenShift path.' },
    ],
    edges: [
      { from: 'did', to: 'cred', label: 'binds key' },
      { from: 'cred', to: 'bsi', label: 'algorithm review', dashed: true },
      { from: 'cred', to: 'eidas', label: 'artifact validation', dashed: true },
      { from: 'tonparse', to: 'tonapi', label: 'validated address' },
      { from: 'tonapi', to: 'notcoin', label: 'jetton query', dashed: true },
      { from: 'eidas', to: 'cf', label: 'outbound fetch', dashed: true },
    ],
  },
];
