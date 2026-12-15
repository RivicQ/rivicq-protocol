export const PLATFORM_VERSION = '0.2.0-pilot.1';
export const RELEASE_STAGE = 'Controlled Pilot';

export interface ProtocolAlgorithm {
  id: string;
  name: string;
  kind: string;
  status: 'implemented' | 'experimental' | 'planned';
  detail: string;
  assumption: string;
}

export const algorithms: ProtocolAlgorithm[] = [
  {
    id: 'schnorr',
    name: 'Proof of knowledge',
    kind: 'Zero-knowledge proof',
    status: 'implemented',
    detail: 'Schnorr sigma protocol over secp256k1 with SHA-256 Fiat–Shamir. Proves possession of the private key behind a public key for a bound message, without revealing the key.',
    assumption: 'Discrete logarithm over secp256k1 and the random oracle model.',
  },
  {
    id: 'range',
    name: 'Range proof',
    kind: 'Zero-knowledge proof',
    status: 'implemented',
    detail: 'Pedersen bit-decomposition with CDS94 OR-proofs. Proves a commitment opens to a value inside [0, 2^bits) for 1–16 bits without revealing the value.',
    assumption: 'Discrete logarithm over secp256k1, random oracle, Pedersen hiding/binding.',
  },
  {
    id: 'merkle',
    name: 'Merkle inclusion',
    kind: 'Commitment structure',
    status: 'implemented',
    detail: 'Poseidon Merkle tree over BN254 with verifiable inclusion paths. Tampered leaves, roots, or paths fail verification.',
    assumption: 'Collision resistance of Poseidon over BN254 (circomlib-compatible constants).',
  },
  {
    id: 'selective-disclosure',
    name: 'Selective disclosure',
    kind: 'Credential proof',
    status: 'experimental',
    detail: 'Issuer-signed credential with Merkleized attributes. Holders disclose selected values and prove key possession bound to a verifier nonce.',
    assumption: 'Trust in the issuer key. The bundled demo issuer is public and grants no real identity assurance.',
  },
  {
    id: 'privacy-passport',
    name: 'Privacy passport',
    kind: 'Leveled credential',
    status: 'experimental',
    detail: 'Leveled passport from pseudonymous to sovereign: issuer attestations, selective disclosure, issuer-bound Pedersen range predicates, multi-issuer quorum and nonce-bound holder proofs.',
    assumption: 'Trust in allowlisted issuer keys. Demo issuers are public and deterministic; no revocation or real identity proofing.',
  },
  {
    id: 'confidential-compute',
    name: 'Confidential compute (research)',
    kind: 'Sealed execution',
    status: 'experimental',
    detail: 'Arcium-style research simulation: ECIES sealed envelopes, in-process threshold predicate evaluation, signed execution receipts and Feldman VSS threshold shares.',
    assumption: 'Local simulation only. Not the Arcium network, no MPC cluster, no hardware enclave or third-party attestation.',
  },
  {
    id: 'groth16',
    name: 'Groth16 zk-SNARK',
    kind: 'Zero-knowledge proof',
    status: 'planned',
    detail: 'Not implemented in this repository. Requires audited R1CS circuits, a circuit-specific trusted setup ceremony, and a verifier key management process.',
    assumption: 'Not yet applicable.',
  },
];

export const primitives = [
  { name: 'Poseidon', target: 'BN254 scalar field', status: 'implemented' as const, use: 'Merkle internal nodes, commitments, attribute leaves' },
  { name: 'Schnorr / Fiat–Shamir', target: 'secp256k1 + SHA-256', status: 'implemented' as const, use: 'Knowledge proofs, holder proof of possession' },
  { name: 'Pedersen commitments', target: 'secp256k1', status: 'implemented' as const, use: 'Range proofs, commitment demos' },
  { name: 'CDS94 OR proofs', target: 'secp256k1', status: 'implemented' as const, use: 'Bit-decomposition range proofs' },
  { name: 'ECDSA', target: 'secp256k1', status: 'experimental' as const, use: 'Credential/passport issuer signatures, execution receipts' },
  { name: 'ECIES', target: 'P-256 / HKDF / AES-256-GCM', status: 'implemented' as const, use: 'Sealed confidential envelopes' },
  { name: 'Feldman VSS', target: 'secp256k1 scalar field', status: 'experimental' as const, use: 'Research threshold secret sharing (no MPC ceremony)' },
  { name: 'MiMC-7-style', target: 'BN254', status: 'experimental' as const, use: 'Research only; non-standard constants; not in proofs' },
  { name: 'Groth16', target: 'BN254', status: 'planned' as const, use: 'Not implemented' },
] as const;

export const releaseNotes = [
  {
    version: '0.2.0-pilot.1',
    date: '2026-12-15',
    title: 'Controlled pilot — guided verification workspace',
    points: [
      'Redesigned application shell with 15-item core navigation, mobile drawer, light/dark/system themes and reduced-motion preference.',
      'Guided Privacy Passport workbench with eight explicit steps, four scenarios, structural preflight checks and a separate authoritative verifier verdict.',
      'Credential Manager, Selective Disclosure workspace and in-memory session wallet. Session keys and vaults never touch browser storage.',
      'New committed core microbenchmark runner, real-browser benchmark harness and /benchmarks evidence page with methodology and limits.',
      'Single-use server verification challenges: POST /api/v1/challenges issues a nonce consumed on the first credential or passport verification attempt.',
      'New /use-cases, /settings, /credentials, /disclosure and /benchmarks routes; homepage rewritten around controlled-pilot scope.',
      'Honest status remains a controlled pilot: no third-party audit, no production issuer lifecycle, public demo issuers and local confidential-compute simulation.',
    ],
  },
  {
    version: '0.1.0-rc.1',
    date: '2026-12-08',
    title: 'Protocol platform release candidate',
    points: [
      'New cryptographic core with real Schnorr knowledge proofs, Pedersen range proofs, Poseidon Merkle trees, commitments, ECIES and selective-disclosure credentials.',
      'Versioned verification API v1 with schema validation, rate limiting and witness-safe structured logging.',
      'Proof Studio, Verification Explorer, Merkle explorer, credential workbench, architecture explorer, and public playground.',
      'Experimental Privacy Passport workbench: leveled issuer attestations, selective disclosure, issuer-bound range predicates and multi-issuer quorum.',
      'Experimental Arcium Lab: sealed envelopes, confidential predicate evaluation, signed execution receipts and threshold share research.',
      'Honest audit documentation: legacy prototype classified, limitations documented, no fabricated metrics.',
    ],
  },
  {
    version: '2.0.0',
    date: '2024-01-15',
    title: 'Legacy crosschain-hub prototype (not production)',
    points: [
      'Retained for historical reference only; proof generation was simulated and verification was a placeholder.',
      'Not part of the verified product surface. See docs/PROTOCOL_AUDIT.md.',
    ],
  },
];

export const notices = [
  {
    tone: 'warning' as const,
    title: 'No independent security audit yet',
    detail: 'The v0.2.0-pilot.1 verification surface has completed internal review and automated testing only. Do not treat it as audited production cryptography.',
    href: '/security',
  },
  {
    tone: 'info' as const,
    title: 'Demo issuer is intentionally public',
    detail: 'Playground credentials and privacy passports use deterministic demo issuer keys. Anyone can mint them; they prove the workflow, not real identity.',
    href: '/identity',
  },
  {
    tone: 'danger' as const,
    title: 'Not post-quantum',
    detail: 'secp256k1 and P-256 are not post-quantum secure. The RivicQ quantum-era roadmap is documented; no PQ claims are made for this release.',
    href: '/docs/KNOWN_LIMITATIONS',
  },
];

export const integrationStatus = [
  { label: 'Verification API v1', status: 'Available', tone: 'implemented' as const, detail: 'Live on this deployment at /api/v1 with independent verification and optional single-use challenge binding.' },
  { label: 'Benchmark evidence', status: 'Available', tone: 'implemented' as const, detail: 'Core Node microbenchmark report plus real-browser harness on /benchmarks; local runtime evidence, not a capacity guarantee.' },
  { label: 'TypeScript SDK', status: 'Source available', tone: 'experimental' as const, detail: 'Typed client in packages/sdk. npm publication pending release approval.' },
  { label: 'Client-side generation', status: 'Available', tone: 'implemented' as const, detail: 'Proofs are generated in the browser; private witnesses never leave the client.' },
  { label: 'did:key identity binding', status: 'Available', tone: 'implemented' as const, detail: 'Holder DIDs are derived from secp256k1 keys and bound into signed credentials.' },
  { label: 'Privacy Passport levels', status: 'Experimental', tone: 'experimental' as const, detail: 'Level 0–3 issuance and verification with demo issuers, selective disclosure and issuer-bound range predicates.' },
  { label: 'Arcium-style confidential compute', status: 'Research', tone: 'experimental' as const, detail: 'Sealed envelopes, in-process predicate evaluation and signed receipts. Not the Arcium network or a hardware enclave.' },
  { label: 'eIDAS / QTSP connector', status: 'Config-gated', tone: 'experimental' as const, detail: 'Forwards artifacts to an external validation service; unconfigured deployments return 503.' },
  { label: 'BSI TR-02102 mapping', status: 'Policy only', tone: 'experimental' as const, detail: 'Algorithm guidance checker with explicit warnings. Not BSI certification.' },
  { label: 'TON / Notcoin observation', status: 'Read-only', tone: 'experimental' as const, detail: 'Public ledger observation only; no ownership proof, payments or custody.' },
  { label: 'Cloudflare Workers', status: 'Build-verified', tone: 'experimental' as const, detail: 'OpenNext build passes; edge WAF/rate-limit settings and deployment await account credentials.' },
  { label: 'Single-use verify challenges', status: 'Available', tone: 'implemented' as const, detail: 'Server-issued nonces for credential/passport verification; per-instance memory store, not shared across replicas.' },
  { label: 'External-route auth', status: 'Configurable', tone: 'experimental' as const, detail: 'API-key/OIDC gate on eIDAS and TON routes; core demo API remains public.' },
  { label: 'Shared rate limiting', status: 'Available', tone: 'implemented' as const, detail: 'Redis/Valkey Lua token bucket with hashed keys and in-memory fallback.' },
  { label: 'OpenShift / Red Hat bundle', status: 'Manifests ready', tone: 'experimental' as const, detail: 'UBI image, Kustomize overlays, NetworkPolicy, Vault/ESO, Keycloak, OSSM and Kyverno examples; not applied to a live cluster.' },
  { label: 'Signed releases', status: 'Pipeline wired', tone: 'experimental' as const, detail: 'Trivy, SBOM, cosign and provenance workflows are configured but not executed until a tag can be pushed.' },
  { label: 'Managed proof service', status: 'Planned', tone: 'planned' as const, detail: 'No hosted witness service is offered; witness custody is a roadmap decision.' },
  { label: 'Webhooks', status: 'Planned', tone: 'planned' as const, detail: 'Verification event delivery is not implemented.' },
  { label: 'Organisation auth & keys', status: 'Planned', tone: 'planned' as const, detail: 'Account centre is local-only; no server account system exists yet.' },
];

export const workflows = [
  {
    title: 'Prove key possession',
    description: 'Generate a Schnorr proof for a bound message and verify it through the independent API.',
    href: '/studio',
    tag: 'Zero-knowledge',
  },
  {
    title: 'Prove a value is in range',
    description: 'Commit to a synthetic amount and prove it lies in a bit-bounded range without revealing it.',
    href: '/studio',
    tag: 'Range proof',
  },
  {
    title: 'Verify Merkle inclusion',
    description: 'Build a Poseidon tree over synthetic records, inspect an inclusion path, and demonstrate tamper rejection.',
    href: '/merkle',
    tag: 'Commitments',
  },
  {
    title: 'Selective credential disclosure',
    description: 'Issue a demo credential and reveal a single predicate while hiding the remaining attributes.',
    href: '/identity',
    tag: 'Credentials',
  },
  {
    title: 'Prove a leveled privacy passport',
    description: 'Issue a passport, disclose minimal attributes and prove an issuer-bound threshold without revealing the value.',
    href: '/passport',
    tag: 'Passport',
  },
  {
    title: 'Evaluate a sealed predicate',
    description: 'Seal an input to the enclave, get a confidential threshold verdict and verify the signed execution receipt.',
    href: '/confidential',
    tag: 'Research',
  },
];

export const errorCodes = [
  { code: 'INVALID_JSON', status: 400, meaning: 'Body was not valid JSON.' },
  { code: 'VALIDATION_ERROR', status: 422, meaning: 'Schema validation failed; details list paths and messages.' },
  { code: 'BODY_TOO_LARGE', status: 413, meaning: 'Body exceeded the 96 KiB API limit.' },
  { code: 'REPLAY_DETECTED', status: 409, meaning: 'Sealed envelope session was already used on this instance.' },
  { code: 'CHALLENGE_INVALID', status: 409, meaning: 'Verification challenge is unknown, expired, scoped to another flow, already used, or bound to a different nonce.' },
  { code: 'RATE_LIMITED', status: 429, meaning: 'Token bucket exhausted; retry after the Retry-After header.' },
  { code: 'METHOD_NOT_ALLOWED', status: 405, meaning: 'Wrong HTTP method for the endpoint.' },
  { code: 'INVALID_POINT', status: 400, meaning: 'A compressed secp256k1 point was malformed or off-curve.' },
  { code: 'INVALID_SCALAR', status: 400, meaning: 'A scalar was out of range or zero where non-zero was required.' },
  { code: 'INVALID_FIELD_ELEMENT', status: 400, meaning: 'A BN254 field element was not canonical.' },
  { code: 'MERKLE_PROOF_INVALID', status: 400, meaning: 'Merkle proof structure was malformed.' },
  { code: 'ECIES_DECRYPT_FAILED', status: 400, meaning: 'Wrong key, tampered envelope, or malformed ECIES data.' },
  { code: 'INTERNAL_ERROR', status: 500, meaning: 'Unexpected server error; quote the requestId to support.' },
];
