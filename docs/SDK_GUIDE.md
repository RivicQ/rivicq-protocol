# SDK Guide

**Package:** `@rivicq/protocol-sdk` v0.2.0-pilot.1
**Status:** Source-only Controlled Pilot. Not published to npm.
**License:** MIT

## 1. What the SDK is

A small typed client over the `/api/v1` verification API. It:

- wraps fetch with JSON handling, timeouts and typed responses,
- maps API errors to `RivicQApiError`,
- exposes every verification endpoint.

It does **not**:

- generate proofs or credentials (use `@rivicq/protocol-core`),
- hold private keys,
- authenticate external-service routes when the deployment enables the gate,
- retry automatically.

## 2. Installation in this monorepo

```bash
npm install
```

Workspace packages are linked automatically:

- `@rivicq/protocol-core`
- `@rivicq/protocol-sdk`

For an external project before npm publication, use a local path or workspace:

```json
{
  "dependencies": {
    "@rivicq/protocol-sdk": "file:../rivicq-protocol/packages/sdk",
    "@rivicq/protocol-core": "file:../rivicq-protocol/packages/core"
  }
}
```

Both packages export TypeScript source (`./src/index.ts`) and require a bundler/tsconfig that resolves TypeScript directly.

## 3. Quick start

```ts
import { RivicQClient, RivicQApiError } from '@rivicq/protocol-sdk';

const client = new RivicQClient({
  baseUrl: 'https://your-deployment.example',
  timeoutMs: 15_000,
});

const health = await client.getHealth();
console.log(health.status, health.version);

const protocol = await client.getProtocolInfo();
for (const algorithm of protocol.algorithms) {
  console.log(algorithm.id, algorithm.status);
}
```

`baseUrl` is required. Trailing slashes are removed. `fetchImpl` can be supplied for tests or non-standard runtimes.

## 4. Options

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `baseUrl` | string | required | Origin of the deployment |
| `fetchImpl` | `typeof fetch` | global `fetch` | For tests/adapters |
| `apiKey` | string | undefined | Sent as `x-api-key`; enforced on eIDAS/TON routes when external-route auth is enabled |
| `timeoutMs` | number | 15000 | Aborts the request via `AbortController` |

## 5. Methods

### 5.1 Health and metadata

```ts
const health = await client.getHealth();
// { status: 'ok', version, uptimeSeconds, time, checks }

const info = await client.getProtocolInfo();
// { protocol, version, environment, algorithms[], limitations[] }
```

### 5.2 Knowledge proof verification

```ts
import { createKnowledgeProof } from '@rivicq/protocol-core';

const proof = createKnowledgeProof(privateKey, 'controlled pilot');
const result = await client.verifyKnowledge(publicKey, 'controlled pilot', proof);
// { valid, reason?, requestId, verificationMs, engine }
```

The SDK sends `{ publicKey, message, proof }`. The statement values must match the artifact.

### 5.3 Range proof verification

```ts
import { createRangeProof } from '@rivicq/protocol-core';

const proof = createRangeProof({ value: 21, bits: 8, context: 'age-check' });
const result = await client.verifyRange(proof, 'age-check');
```

`expectedContext` is optional; when supplied, an artifact with a different context fails.

### 5.4 Commitment opening verification

```ts
const result = await client.verifyCommitment(commitment, value.toString(), blinding);
```

Reminder: this reveals the value to the verifier. Prefer `verifyRange` when confidentiality matters.

### 5.5 Merkle

```ts
const built = await client.buildMerkleTree(['0x1', '0x2', '0x3'], 3);
// { root, depth, leafCount, capacity, requestId }

const ok = await client.verifyMerkleProof({
  root: built.root,
  leaf: '0x2',
  index: 1,
  pathElements: ['…'],
  pathIndices: [0],
});
```

Build locally with `PoseidonMerkleTree` for up to 4096 leaves; the API build endpoint is capped at 256.

### 5.6 Verification challenges

```ts
const challenge = await client.createChallenge();
// Build the credential/passport presentation with challenge.nonce.
const verdict = await client.verifyCredential(presentation, challenge.nonce, challenge.challengeId);
```

- `createChallenge()` calls `POST /api/v1/challenges`.
- `verifyCredential(presentation, nonce, challengeId?)` and `verifyPassport(presentation, nonce, requiredLevel?, challengeId?)` accept the optional challenge.
- Challenges expire after five minutes and are consumed on the first attempt. The server store is per instance; use a shared platform service if you need cross-replica replay protection.
- Omitting `challengeId` preserves the older equality-only nonce check for compatibility.

### 5.7 Demo credentials

```ts
import { generateKeyPair, keyPairToDidKey } from '@rivicq/protocol-core';

const holder = generateKeyPair();
const issued = await client.issueDemoCredential({
  holderPublicKey: holder.publicKey,
  holderDid: keyPairToDidKey(holder.publicKey), // optional; must match the key if supplied
  attributes: [
    { name: 'birthdate', value: '1990-01-01' },
    { name: 'country', value: 'NL' },
  ],
});

// issued.vault is private — keep it client-side.
```

```ts
const result = await client.verifyCredential(presentation, nonce);
// { valid, disclosed?, issuer?, holderDid?, reason?, requestId, verificationMs, engine }
```

The presentation must embed the same nonce the verifier supplied. Generate a fresh nonce per verification. Credentials issued by this release include a signed `holderDid`, and verification rejects a DID that does not resolve to `holderPublicKey`.

### 5.8 Privacy passports

```ts
import { generateKeyPair, presentPrivacyPassport } from '@rivicq/protocol-core';

const holder = generateKeyPair();
const issued = await client.issueDemoPassport({
  level: 2,
  holderPublicKey: holder.publicKey,
  attributes: [
    { name: 'country', value: 'DE' },
    { name: 'age', value: '36' },
    { name: 'incomeK', value: '72' },
  ],
  predicateAttributes: [
    { name: 'age', bits: 8 },
    { name: 'incomeK', bits: 8 },
  ],
});
// issued.vault is private — keep it client-side.

const presentation = presentPrivacyPassport({
  passport: issued.passport,
  vault: issued.vault,
  holderPrivateKey: holder.privateKey,
  disclose: ['country'],
  predicates: [{ claim: 'age', operator: 'gte', threshold: 18 }],
  nonce,
});

const result = await client.verifyPassport(presentation, nonce, 2);
// { valid, level?, levelName?, holderDid?, disclosed?, predicates?, issuers?, reason?, … }
```

Levels 2 and 3 require predicate attributes. Level 3 additionally requires two issuer attestations and a sealed-claims reference, which `issueDemoPassport` supplies using the public demo issuers. The API verifies; construction and vault custody stay client-side via core.

### 5.9 Confidential compute (research)

```ts
import { sealConfidentialPayload } from '@rivicq/protocol-core';

const key = await client.getConfidentialKey();
const sealed = await sealConfidentialPayload({
  payload: { operation: 'predicate', claim: 'age', value: '36', threshold: '18', operator: 'gte' },
  recipientPublicKeyJwk: key.enclave.publicKeyJwk,
  context: key.enclave.acceptedContext,
  purpose: 'sdk-demo',
  ttlSeconds: 300,
});

const evaluation = await client.verifyConfidentialEnvelope(sealed);
// { valid, verdict, result, receipt, receiptValid, confidential, … }

const receiptCheck = await client.verifyConfidentialReceipt(evaluation.receipt);
```

This is a local simulation of an Arcium-style threat model, not the Arcium network. Demo deployments use public deterministic enclave keys. Envelope sessions are single-use per instance.

### 5.10 Standards and Web3 observation

```ts
const standards = await client.getStandards();
// DID methods, eIDAS configuration state, BSI profile, TON/Notcoin status

const bsi = await client.checkBsi([
  { algorithm: 'AES-256-GCM', keyBits: 256 },
  { algorithm: 'schnorr-secp256k1-sha256' },
]);
// { profile, compliant, findings[], disclaimer, requestId }

const eidas = await client.validateEidas({
  format: 'xades',
  document: '<base64>',
  signature: '<base64>',
});
// Requires RIVICQ_EIDAS_VALIDATION_URL on the deployment.

const ton = await client.getTonAccount('EQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N');
// Read-only account observation; ownershipProven is always false.
```

These methods are experimental integration surfaces. `validateEidas` throws `RivicQApiError` with `EIDAS_NOT_CONFIGURED` (503) when the deployment has no QTSP endpoint.

## 6. Generating artifacts alongside the SDK

The API verifies; core generates. Typical holder flow:

```ts
import {
  generateKeyPair,
  createKnowledgeProof,
  createRangeProof,
  createPedersenCommitment,
  PoseidonMerkleTree,
  issueCredential,
  createCredentialPresentation,
} from '@rivicq/protocol-core';

const keys = generateKeyPair();
const knowledge = createKnowledgeProof(keys.privateKey, 'hello');
const range = createRangeProof({ value: 42, bits: 8, context: 'demo' });
const commitment = createPedersenCommitment(1234n);

const tree = PoseidonMerkleTree.fromLeaves(['0x1', '0x2']);
const proof = tree.getProof(1);
```

Do not send private keys, values, blindings or vaults to the verification API.

## 7. Error handling

```ts
try {
  await client.verifyRange(proof, 'expected-context');
} catch (error) {
  if (error instanceof RivicQApiError) {
    console.error(error.status, error.code, error.requestId, error.details);
    // 400/405/413/422/429/500 are transport/input failures.
    // A valid=false verdict is NOT an exception: it returns normally.
  }
}
```

`RivicQApiError` fields:

| Field | Meaning |
| --- | --- |
| `status` | HTTP status |
| `code` | API error code |
| `requestId` | Correlation ID |
| `details` | Optional schema issues |

A verification failure (`valid: false`) resolves successfully. Treat it as a normal result, not an exception.

## 8. Timeouts and cancellation

The client applies `timeoutMs` to each call. There is no built-in retry. For production integrations, add bounded retries with backoff for network errors and 5xx, but do not retry 4xx or 429 blindly.

The SDK does not currently accept an external `AbortSignal`.

## 9. Runtime requirements

- Modern runtime with `fetch` and `AbortController` (Node 20+, modern browsers, edge runtimes that support Node-compatible fetch).
- TypeScript 5.x recommended.
- Core proof generation requires `crypto.getRandomValues` and, for ECIES, `crypto.subtle`.

## 10. Security notes

- Never put witness material in API requests.
- Treat artifacts as public. They prove statements, not confidentiality.
- A `valid: true` result is only as meaningful as the issuer allowlist and statement you configure.
- Demo credentials are worthless for identity.
- Pin your deployment’s API origin; do not derive it from untrusted input.
- There is no certificate pinning, request signing or server authentication beyond TLS.

## 11. Versioning

- SDK version tracks the platform (`0.2.0-pilot.1`).
- API path is `/api/v1`.
- No compatibility guarantee is offered before 1.0.
- Source-only distribution means consumers compile the SDK themselves.

## 12. Roadmap for the SDK

- npm publication with built ESM/CJS and `.d.ts`.
- External `AbortSignal` support.
- Configurable retry policy.
- Optional request signing / API keys once authentication exists.
- Higher-level helpers for verifier nonce issuance (requires server state).

## 13. Related documents

- `API_REFERENCE.md`
- `DEMO_GUIDE.md`
- `KNOWN_LIMITATIONS.md`
