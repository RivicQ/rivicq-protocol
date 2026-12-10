export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  title: string;
  summary: string;
  body?: string;
  response: string;
  notes?: string;
}

export const API_BASE = '/api/v1';

export const apiEndpoints: ApiEndpoint[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/api/v1/health',
    title: 'Health',
    summary: 'Liveness and basic engine checks. Suitable for uptime probes. Public, no authentication.',
    response: 'status, version, time, uptimeSeconds, environment, checks',
  },
  {
    id: 'protocol',
    method: 'GET',
    path: '/api/v1/protocol',
    title: 'Protocol metadata',
    summary: 'Versioned list of implemented algorithms, assumptions and release limitations. Machine-readable honesty surface.',
    response: 'protocol, version, engineVersion, apiVersion, algorithms[], limitations[]',
    notes: 'The demo issuer public key is not exposed by this endpoint; only the trust-policy source label is returned.',
  },
  {
    id: 'verify-knowledge',
    method: 'POST',
    path: '/api/v1/verify/knowledge',
    title: 'Verify knowledge proof',
    summary: 'Verifies a Schnorr proof of knowledge bound to a message. The public key and message are part of the statement.',
    body: JSON.stringify(
      {
        publicKey: '0x02…compressed secp256k1 point',
        message: 'statement message',
        proof: { algorithm: 'schnorr-secp256k1-sha256', version: 1, commitment: '0x02…', response: '0x…', challenge: '0x…' },
      },
      null,
      2,
    ),
    response: 'valid, reason?, requestId, verificationMs, engine',
  },
  {
    id: 'verify-range',
    method: 'POST',
    path: '/api/v1/verify/range',
    title: 'Verify range proof',
    summary: 'Verifies a CDS94 OR-proof that a Pedersen commitment opens to a value in [0, 2^bits), 1–16 bits.',
    body: JSON.stringify(
      { proof: { algorithm: 'pedersen-or-range-proof-secp256k1', version: 1, bits: 8, context: 'demo', commitment: '0x02…', bitProofs: [] }, expectedContext: 'demo' },
      null,
      2,
    ),
    response: 'valid, reason?, requestId, verificationMs, engine',
    notes: 'expectedContext is optional; when supplied it must match the proof context exactly.',
  },
  {
    id: 'verify-commitment',
    method: 'POST',
    path: '/api/v1/commitments/verify',
    title: 'Verify commitment opening',
    summary: 'Recomputes a Pedersen commitment from a supplied opening. The request necessarily contains the private opening.',
    body: JSON.stringify({ commitment: '0x02…', value: '1000', blinding: '0x…' }, null, 2),
    response: 'valid, reason?, requestId, verificationMs, engine',
    notes: 'Prefer a range or knowledge proof when the verifier should not learn the opening.',
  },
  {
    id: 'merkle-build',
    method: 'POST',
    path: '/api/v1/merkle/build',
    title: 'Build Merkle tree',
    summary: 'Builds a Poseidon Merkle tree from canonical BN254 field-element leaves and returns the root.',
    body: JSON.stringify({ leaves: ['0x1', '0x2', '0x3', '0x4'] }, null, 2),
    response: 'root, depth, leafCount, capacity, requestId',
    notes: 'Leaves must be canonical field-element hex, not arbitrary text. The web app derives demo leaves with SHA-256.',
  },
  {
    id: 'merkle-verify',
    method: 'POST',
    path: '/api/v1/merkle/verify',
    title: 'Verify Merkle inclusion',
    summary: 'Recomputes an inclusion path with Poseidon and compares it with the claimed root.',
    body: JSON.stringify({ root: '0x…', leaf: '0x…', index: 2, pathElements: ['0x…'], pathIndices: [0] }, null, 2),
    response: 'valid, reason?, requestId, verificationMs, engine',
  },
  {
    id: 'credentials-issue-demo',
    method: 'POST',
    path: '/api/v1/credentials/issue-demo',
    title: 'Issue demo credential',
    summary: 'Issues a credential signed with the public, deterministic demo issuer key. Returns the credential and private holder vault.',
    body: JSON.stringify(
      {
        holderPublicKey: '0x02…holder secp256k1 public key',
        holderDid: 'did:key:z… (optional; must match the holder key)',
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
        ],
        schema: 'rivicq.demo.attributes.v1',
      },
      null,
      2,
    ),
    response: 'credential, vault, warning, requestId',
    notes: 'DEMO ONLY. The response contains private witness material (the vault). Do not persist or log it; never use this key in production.',
  },
  {
    id: 'standards',
    method: 'GET',
    path: '/api/v1/standards',
    title: 'Standards status',
    summary: 'Machine-readable DID methods, eIDAS/BSI/TON configuration, external-route auth and rate-limit backend. No secrets are returned.',
    response: 'standard { did, eidas, bsi, web3, credentials }, security, requestId',
    notes: 'eIDAS and Notcoin configuration state only; endpoint URLs and keys are never exposed.',
  },
  {
    id: 'standards-bsi',
    method: 'POST',
    path: '/api/v1/standards/bsi/check',
    title: 'BSI TR-02102 check',
    summary: 'Maps algorithm names and optional key sizes to recommended, acceptable, warning, forbidden or unknown findings.',
    body: JSON.stringify({ algorithms: [{ algorithm: 'AES-256-GCM', keyBits: 256 }, { algorithm: 'schnorr-secp256k1-sha256' }] }, null, 2),
    response: 'profile, compliant, findings[], disclaimer, requestId',
    notes: 'Policy mapping only. Not BSI certification or approval.',
  },
  {
    id: 'standards-eidas',
    method: 'POST',
    path: '/api/v1/standards/eidas/validate',
    title: 'eIDAS external validation',
    summary: 'Forwards XAdES/PAdES/CAdES/JAdES artifacts to the configured QTSP validation service and returns an external-marked result.',
    body: JSON.stringify({ format: 'xades', document: 'AA==', signature: 'AA==' }, null, 2),
    response: 'configured, external, upstreamStatus, accepted, body, disclaimer, requestId',
    notes: 'Requires RIVICQ_EIDAS_VALIDATION_URL and, when enabled, an API key or OIDC bearer token. Returns 503 EIDAS_NOT_CONFIGURED without an endpoint. accepted means upstream 2xx, not local validation.',
  },
  {
    id: 'ton-account',
    method: 'GET',
    path: '/api/v1/web3/ton/account?address=EQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N',
    title: 'TON account observation',
    summary: 'Validates a TON address and observes public account state and optional Notcoin jetton balance. Read-only.',
    response: 'address, account, notcoin, verification { mode, ownershipProven: false }, requestId',
    notes: 'Requires an API key or OIDC bearer token when external-route auth is enabled. No signing, payment, custody or TON Connect ownership proof. Notcoin requires RIVICQ_NOTCOIN_JETTON_MASTER.',
  },
  {
    id: 'credentials-verify',
    method: 'POST',
    path: '/api/v1/credentials/verify',
    title: 'Verify credential presentation',
    summary: 'Verifies the issuer signature, selected Merkle openings, holder proof and verifier nonce binding.',
    body: JSON.stringify({ presentation: { algorithm: 'rivicq-selective-disclosure-v1', version: 1, disclosed: [], nonce: '…' }, nonce: '…' }, null, 2),
    response: 'valid, reason?, disclosed?, issuer?, holderDid?, requestId, verificationMs, engine',
    notes: 'The default deployment trusts only the demo issuer key. Nonce comparison is enforced server-side.',
  },
];

export const apiGroups = [
  { title: 'Service', ids: ['health', 'protocol'] },
  { title: 'Proof verification', ids: ['verify-knowledge', 'verify-range', 'verify-commitment'] },
  { title: 'Merkle', ids: ['merkle-build', 'merkle-verify'] },
  { title: 'Credentials', ids: ['credentials-issue-demo', 'credentials-verify'] },
  { title: 'Standards & Web3', ids: ['standards', 'standards-bsi', 'standards-eidas', 'ton-account'] },
];

export const commonHeaders = [
  { name: 'content-type', value: 'application/json', applies: 'POST requests' },
  { name: 'x-request-id', value: 'generated server-side', applies: 'all responses' },
  { name: 'cache-control', value: 'no-store', applies: 'all API responses' },
  { name: 'retry-after', value: 'seconds', applies: '429 responses' },
  { name: 'x-rivicq-demo', value: 'true', applies: 'demo issuance responses' },
];
