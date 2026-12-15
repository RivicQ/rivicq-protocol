# API Reference — v1

**Platform:** RivicQ Protocol 0.2.0-pilot.1 (Controlled Pilot)
**Base path:** `/api/v1`
**Content type:** `application/json`
**Status:** Public evaluation API with optional authentication on external-service routes. No SLA.

## 1. Conventions

### 1.1 Request headers

| Header | Required | Notes |
| --- | --- | --- |
| `content-type: application/json` | POST | JSON only |
| `x-api-key` | Conditional | Required on external-service routes when auth is enabled |
| `authorization: Bearer <token>` | Conditional | API key or OIDC JWT on external-service routes when auth is enabled |
| `x-forwarded-for` / `x-real-ip` | No | Used for rate-limit keying; set by your proxy |

### 1.2 Response headers

| Header | Value |
| --- | --- |
| `content-type` | `application/json` |
| `x-request-id` | UUID for correlation |
| `cache-control` | `no-store` |
| `x-rivicq-demo` | `true` on demo issuance only |
| `retry-after` | Seconds, on 429 |
| `allow` | On 405 |
| `www-authenticate` | On 401 |
| `content-security-policy` | On HTML responses |
| `strict-transport-security` | On HTTPS production responses |

### 1.3 Verification envelope

Proof-verifying endpoints return:

```json
{
  "valid": true,
  "reason": "optional human-readable reason when valid is false",
  "requestId": "0f8fad5b-d9cb-469f-a165-70867728950e",
  "verificationMs": 1.42,
  "engine": {
    "name": "rivicq-protocol-core",
    "version": "0.2.0-pilot.1",
    "algorithm": "schnorr-secp256k1-sha256"
  }
}
```

`valid: false` with HTTP 200 is a normal verification failure. HTTP 4xx indicates a structural or input failure. Do not treat `reason` as a stable machine-readable code.

### 1.4 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request failed schema validation.",
    "requestId": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "details": [{ "path": "message", "message": "String must contain at most 2048 character(s)" }]
  }
}
```

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_JSON` | Missing or malformed JSON |
| 400 | `INVALID_INPUT`, `INVALID_HEX`, `INVALID_SCALAR`, `INVALID_POINT`, `INVALID_FIELD_ELEMENT`, `INVALID_KEY`, `INVALID_PROOF`, `INVALID_RANGE`, `CREDENTIAL_INVALID`, `ENCODING_ERROR`, `ECIES_DECRYPT_FAILED` | Protocol-level input rejection |
| 405 | `METHOD_NOT_ALLOWED` | Wrong method |
| 409 | `REPLAY_DETECTED` | Single-use sealed envelope session already consumed on this instance |
| 409 | `CHALLENGE_INVALID` | Verification challenge is unknown, expired, wrong-purpose, already used, or bound to a different nonce |
| 413 | `BODY_TOO_LARGE` | Over 96 KiB |
| 422 | `VALIDATION_ERROR` | Schema failure; `details` may be present |
| 401 | `AUTH_REQUIRED`, `INVALID_CREDENTIALS` | External route requires or rejected a credential |
| 403 | `INSUFFICIENT_SCOPE` | OIDC token lacks the required scope |
| 429 | `RATE_LIMITED` | Token bucket exhausted |
| 503 | `AUTH_NOT_CONFIGURED`, `EIDAS_NOT_CONFIGURED` | Required auth or external connector is not configured |
| 500 | `INTERNAL_ERROR` | Unhandled server error |

### 1.5 Limits

- Body: 96 KiB (pre-checked `content-length` and post-read length).
- Rate: `RIVICQ_RATE_LIMIT_PER_MINUTE` (default 60) per client key. Shared across replicas when `RIVICQ_REDIS_URL` is set; otherwise per instance.
- Client key: first `x-forwarded-for` address, else `x-real-ip`, else `cf-connecting-ip`, else `local`. Client keys are SHA-256 hashed before shared-store persistence.
- No per-key quota or tenant isolation.
- Core demo/verification endpoints are unauthenticated. `POST /api/v1/standards/eidas/validate` and `GET /api/v1/web3/ton/account` require an API key or OIDC bearer token when `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL=true` or auth is configured.
- Algorithmic bounds are documented per endpoint.

### 1.6 Authentication on external-service routes

Auth is fail-closed when required but unconfigured (`503 AUTH_NOT_CONFIGURED`). API keys are compared as SHA-256 digests in constant time. OIDC tokens are verified against the configured issuer, audience, JWKS and optional required scope. This is not a general authorisation or tenant boundary for the core demo API.

## 2. Health

### `GET /api/v1/health`

```json
{
  "status": "ok",
  "platform": "rivicq-protocol",
  "version": "0.2.0-pilot.1",
  "time": "2026-12-08T12:00:00.000Z",
  "uptimeSeconds": 1234,
  "environment": "production",
  "checks": { "api": "ok", "engine": "ok" }
}
```

The health check does not execute cryptography. `status: ok` means the process can answer requests.

## 3. Protocol metadata

### `GET /api/v1/protocol`

Returns platform and engine versions, algorithm status (`implemented` / `experimental` / `planned`), assumptions, proof-system description, credential trust-policy source and explicit limitations.

Use this endpoint to drive capability detection instead of hard-coding assumptions. Fields may be added; existing fields are stable within v1.

## 4. Knowledge proof

### `POST /api/v1/verify/knowledge`

Verifies knowledge of a secp256k1 scalar bound to a message.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `publicKey` | string | Yes | 1–200 chars; compressed secp256k1 point |
| `message` | string | Yes | 1–2048 chars; core limit 1024 bytes |
| `proof` | object | Yes | Artifact from `createKnowledgeProof` |

```json
{
  "publicKey": "0x02…",
  "message": "Release candidate verification",
  "proof": {
    "algorithm": "schnorr-secp256k1-sha256",
    "version": 1,
    "publicKey": "0x02…",
    "message": "Release candidate verification",
    "commitment": "0x02…",
    "response": "0x…",
    "challenge": "0x…"
  }
}
```

**Response:** verification envelope with `engine.algorithm = "schnorr-secp256k1-sha256"`.

The verifier recomputes the challenge from `publicKey`, `commitment` and `message`. An embedded `challenge` that differs is rejected. Mismatched `publicKey`/`message` between the outer statement and the artifact fails verification.

## 5. Range proof

### `POST /api/v1/verify/range`

Verifies that a Pedersen commitment opens to a value in `[0, 2^bits)`.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `proof` | object | Yes | Artifact from `createRangeProof` |
| `expectedContext` | string | No | 0–512 chars; exact match required if supplied |

The proof carries `bits` (1–16), `context`, `commitment` and exactly `bits` bit proofs. The verifier recomputes branch challenges and the overall commitment.

**Response:** verification envelope with `engine.algorithm = "pedersen-or-range-proof-secp256k1"`.

## 6. Commitment opening

### `POST /api/v1/commitments/verify`

Recomputes `C = v·G + r·H` and compares it to the supplied commitment.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `commitment` | string | Yes | 1–200 chars; compressed secp256k1 point |
| `value` | string or number | Yes | 0x/string ≤40 chars, or non-negative integer; ≤ 2^64−1 |
| `blinding` | string | Yes | 1–100 chars; canonical scalar |

**Privacy warning:** this endpoint receives the value and blinding in plaintext. It is not zero knowledge. Use range proofs when the verifier should not learn the value.

**Response:** verification envelope with `engine.algorithm = "pedersen-secp256k1"`.

## 7. Merkle build

### `POST /api/v1/merkle/build`

Builds a Poseidon Merkle tree and returns the root.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `leaves` | string[] | Yes | 1–256; each 3–80 chars; canonical field elements |
| `depth` | number | No | 1–16; must fit `leaves` |

```json
{ "leaves": ["0x1", "0x2", "0x3"], "depth": 3 }
```

**Response**

```json
{
  "root": "0x…",
  "depth": 3,
  "leafCount": 3,
  "capacity": 8,
  "requestId": "…"
}
```

Malformed field elements return 400. Empty or oversized arrays return 422. Core supports up to 4096 leaves locally; the API build endpoint is capped at 256 for resource reasons.

## 8. Merkle verify

### `POST /api/v1/merkle/verify`

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `root` | string | Yes | 3–80 chars |
| `leaf` | string | Yes | 3–80 chars |
| `index` | number | Yes | 0–65535 |
| `pathElements` | string[] | Yes | 1–32; 3–80 chars each |
| `pathIndices` | number[] | Yes | 1–32; each 0 or 1 |

The path length must equal the tree depth implied by the root construction, and `pathIndices` must be consistent with `index` (bit order: least significant bit first). Any inconsistency is a failure.

**Response:** verification envelope with `engine.algorithm = "poseidon-bn254"`.

## 9. Demo credential issuance

### `POST /api/v1/credentials/issue-demo`

**DEMO ONLY.** Issues a credential signed by the public, deterministic demo issuer. No identity assurance whatsoever. Anyone can call this endpoint and create attributes of their choosing.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `holderPublicKey` | string | Yes | 10–200 chars; compressed secp256k1 point |
| `holderDid` | string | No | Must equal the did:key derived from `holderPublicKey`; derived automatically when omitted |
| `attributes` | array | Yes | 1–16 `{ name, value }`; unique names |
| `attributes[].name` | string | Yes | 1–64; `^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$` |
| `attributes[].value` | string / number / boolean | Yes | string ≤200; finite number |
| `schema` | string | No | ≤80 chars |

**Response**

```json
{
  "credential": { "type": "RivicQAttributeCredential", "version": 1, "holderDid": "did:key:z…", "…": "…" },
  "vault": [
    {
      "name": "birthdate",
      "value": "1990-01-01",
      "salt": "0x…",
      "leaf": "0x…",
      "pathElements": ["0x…"],
      "pathIndices": [0]
    }
  ],
  "warning": "DEMO ISSUER: the issuer key is public and deterministic. The vault contains private witness material; keep it in the holder client and never upload it.",
  "requestId": "…"
}
```

The vault contains private values, salts and inclusion paths. Keep it client-side. The response sets `x-rivicq-demo: true`.

## 10. Verification challenges (optional, single-use)

### `POST /api/v1/challenges`

No request body is required. Issues a verifier nonce bound to a single verification attempt.

```json
{
  "challengeId": "0f8fad5b-d9cb-469f-a165-70867728950e",
  "nonce": "base64url-32-bytes",
  "purpose": "any",
  "expiresAt": "2026-12-15T12:05:00.000Z",
  "expiresInSeconds": 300,
  "ttlSeconds": 300,
  "reuse": "single-use",
  "algorithm": "rivicq-single-use-challenge-v1",
  "storage": "per-instance-memory",
  "note": "…",
  "requestId": "…"
}
```

- Challenges expire after 5 minutes and are consumed on the first verification attempt, including failed nonce comparisons.
- Pass `challengeId` and the matching `nonce` to `POST /api/v1/credentials/verify` or `POST /api/v1/passport/verify`.
- Unknown, expired, wrong-purpose, mismatched or reused challenges return `409 CHALLENGE_INVALID`.
- `challengeId` is optional for backward compatibility; deployments that need guaranteed freshness for a verification must require verifiers to use it.
- Challenges are held in per-process memory only. Multi-replica deployments need a shared store or sticky routing at the platform layer.
- The hosted UI's **Server nonce** control uses this endpoint; local verification does not consume a server challenge.

## 11. Credential verification

### `POST /api/v1/credentials/verify`

Verifies a selective-disclosure presentation.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `presentation` | object | Yes | From `createCredentialPresentation` |
| `nonce` | string | Yes | 8–128 chars; verifier challenge |
| `challengeId` | UUID | No | From `POST /api/v1/challenges`; consumed on this attempt |

Checks performed:

1. Credential type and version.
2. Holder DID is present and resolves to `holderPublicKey`.
3. Issuer public key against the deployment allowlist (`RIVICQ_TRUSTED_ISSUER_KEYS`, default demo issuer).
4. Issuer ECDSA signature over canonical credential JSON.
5. Each disclosed attribute recomputes to a leaf included in the signed root; duplicates and unknown names rejected.
6. Holder Schnorr proof over the message binding credential digest, disclosed set and nonce.
7. `presentation.nonce === nonce`.
8. If `challengeId` is present, it must exist, be unexpired and unused, be scoped to credentials, and match `nonce` exactly; it is consumed before cryptographic verification.

**Response:** verification envelope plus `disclosed`, `issuer` and `holderDid` on success. A mismatched nonce returns `valid: false` with a nonce-binding reason.

## 12. Standards status

### `GET /api/v1/standards`

Returns machine-readable interoperability status: DID methods, eIDAS connector configuration, BSI profile identifier, TON read-only mode and Notcoin configuration. Also reports whether external-route auth is required, which methods are configured, and whether the rate limiter is shared. It does not return secrets or internal endpoint URLs.

## 13. BSI policy check

### `POST /api/v1/standards/bsi/check`

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `algorithms` | array | Yes | 1–64 entries |
| `algorithms[].algorithm` | string | Yes | 1–120 chars |
| `algorithms[].keyBits` | integer | No | 1–1,000,000 |
| `algorithms[].mode` | string | No | ≤40 chars |

**Response:** `{ profile, compliant, findings[], disclaimer, requestId }`. `compliant` is false when any finding is `forbidden` or `unknown`. This is a policy mapping, not BSI certification.

## 14. eIDAS connector

### `POST /api/v1/standards/eidas/validate`

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `format` | enum | Yes | `xades`, `pades`, `cades`, `jades` |
| `document` | string | Yes | 1–65,536 chars (base64) |
| `signature` | string | Yes | 1–16,384 chars (base64) |
| `chain` | string[] | No | ≤8 base64 certificates, each ≤32,768 chars |

Forwards the artifacts to the QTSP service configured by `RIVICQ_EIDAS_VALIDATION_URL`. Requires an API key or OIDC bearer token when external-route auth is enabled. Returns 503 `EIDAS_NOT_CONFIGURED` when no endpoint is configured, and 502 `EIDAS_UPSTREAM_ERROR` on timeout or invalid upstream response. `accepted: true` means only that the upstream returned HTTP 2xx; it is not a local eIDAS verdict.

## 15. TON account observation

### `GET /api/v1/web3/ton/account?address=<address>`

Validates a friendly or raw TON address locally, then observes account state and optional Notcoin jetton balances through a TON API. Requires an API key or OIDC bearer token when external-route auth is enabled. Returns the normalised address, observed status, nanoTON balance, Notcoin status and `ownershipProven: false`. Read-only: no signing, payment, custody or ownership proof.

## 16. Privacy passport issuance (demo)

### `POST /api/v1/passport/issue-demo`

**DEMO ONLY.** Issues a leveled privacy passport signed by public, deterministic demo issuer keys. No identity assurance. Level 3 uses a second demo issuer and embeds a sealed-claims reference.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `level` | integer | Yes | 0–3 |
| `holderPublicKey` | string | Yes | compressed secp256k1 point |
| `holderDid` | string | No | must equal the did:key derived from `holderPublicKey` |
| `attributes` | array | Yes | 1–32 unique `{ name, value }` |
| `predicateAttributes` | array | L2/L3 | ≤ 8 `{ name, bits }`; attribute must be a non-negative integer; bits 1–16 |
| `purpose` | string | No | ≤ 128 chars |
| `expiresInDays` | integer | No | 1–365; defaults to policy maximum |
| `schema` | string | No | ≤ 80 chars |

Response: `passport`, `vault`, `levelPolicy`, `warning`, `requestId`, `engine`. Level 2/3 require predicate commitments; Level 3 requires two issuer attestations and a sealed-claims reference. The response sets `x-rivicq-demo: true` and includes private witness material in `vault`.

## 17. Privacy passport verification

### `POST /api/v1/passport/verify`

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `presentation` | object | Yes | from `presentPrivacyPassport` |
| `nonce` | string | Yes | 8–128 chars; must equal `presentation.nonce` |
| `requiredLevel` | integer | No | 0–3 |
| `challengeId` | UUID | No | From `POST /api/v1/challenges`; consumed on this attempt |

Checks: passport type/version, level policy and validity window, holder DID binding, every issuer ECDSA attestation against the trusted set, disclosed Merkle openings, issuer-bound range proofs over distinct claims, nonce binding and the holder Schnorr proof. Level 3 requires ≥ 2 distinct predicate claims and a structurally valid sealed-claims reference.

Response: verification envelope plus `level`, `levelName`, `holderDid`, `disclosed`, `predicates`, `issuers` and `confidential`. If `challengeId` is present it must exist, be unexpired and unused, be scoped to passports, and match `nonce`; it is consumed before cryptographic verification. Trusted issuers default to both public demo keys; configure `RIVICQ_TRUSTED_ISSUER_KEYS`. No revocation or issuer status checks.

## 18. Confidential compute (research)

> Local research simulation of an Arcium-style threat model. Not the Arcium network, no MPC cluster, hardware enclave or third-party attestation. See `ARCIUM_CONFIDENTIAL_COMPUTE.md`.

### `GET /api/v1/confidential/key`

Returns `enclave { id, mode, publicKeyJwk, signingPublicKey, policyVersion, acceptedContext, maxPlaintextBytes, maxTtlSeconds }`, `capabilities`, `warnings`, `requestId` and `engine`. No private key material. Without `RIVICQ_ENCLAVE_PRIVATE_JWK` and `RIVICQ_ENCLAVE_SIGNING_KEY` the public deterministic demo enclave is reported as `mode: "demo"`.

### `POST /api/v1/confidential/verify`

Body: `{ "sealed": { … } }`. Opens a single-use sealed envelope, evaluates a 64-bit JSON predicate (`gte`/`lte`) in memory and returns `valid`, `verdict`, `result`, a signed `receipt`, `receiptValid`, `confidential`, `warnings`, `requestId`, `verificationMs` and `engine`. The witness is never returned or logged. Optional `commitment`/`blinding` fields bind the verdict to a Pedersen commitment. Reusing a session returns `409 REPLAY_DETECTED`; tracking is per instance, not shared across replicas or restarts.

### `POST /api/v1/confidential/receipt/verify`

Body: `{ "receipt": { … } }`. Recomputes the canonical receipt body, verifies the secp256k1 signature against the deployment enclave signer and returns `valid`, plus `receiptId`, `sessionId`, `verdict` and `enclaveId` on success. A valid receipt proves signer authorship only, not execution correctness or code identity.

## 19. Examples

### curl

```bash
curl -s https://your-deployment.example/api/v1/health | jq

curl -s https://your-deployment.example/api/v1/verify/knowledge \
  -H 'content-type: application/json' \
  --data @knowledge-body.json | jq
```

### TypeScript

```ts
import { RivicQClient } from '@rivicq/protocol-sdk';

const client = new RivicQClient({ baseUrl: 'https://your-deployment.example' });
const health = await client.getHealth();
const result = await client.verifyKnowledge(publicKey, message, proof);
```

See `SDK_GUIDE.md`.

## 20. Versioning and compatibility

- API version is in the path (`/api/v1`).
- Fields may be added to responses within v1; clients must ignore unknown fields.
- Removed or renamed fields require a new major path.
- Algorithm and artifact `version` fields are independent of the platform version.
- No deprecation policy has been exercised yet; assume evaluation-grade stability.

## 21. What this API is not

- Not an identity provider.
- Not a certificate authority.
- Not a compliance oracle.
- Not an audit log (nothing is persisted).
- Not a general authorisation boundary; the core demo API is public, and only external-service routes can be gated.
- Not an on-chain gateway.
- Not an eIDAS certification or trust-list validator.
- Not a TON ownership proof or payment service.
- Not the Arcium network, an MPC service, a hardware enclave or a confidential-compute attestation service.
- Not an identity authority; demo passport issuers are public and deterministic.
