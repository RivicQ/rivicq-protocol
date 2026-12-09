# API Reference — v1

**Platform:** RivicQ Protocol 0.1.0 (Release Candidate)
**Base path:** `/api/v1`
**Content type:** `application/json`
**Status:** Public evaluation API. No authentication. No SLA.

## 1. Conventions

### 1.1 Request headers

| Header | Required | Notes |
| --- | --- | --- |
| `content-type: application/json` | POST | JSON only |
| `x-api-key` | No | Accepted by the SDK but **not enforced** in v0.1.0 |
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
    "version": "0.1.0",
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
| 400 | `INVALID_INPUT`, `INVALID_HEX`, `INVALID_SCALAR`, `INVALID_POINT`, `INVALID_FIELD_ELEMENT`, `INVALID_KEY`, `INVALID_PROOF`, `INVALID_RANGE`, `CREDENTIAL_INVALID`, `ENCODING_ERROR` | Protocol-level input rejection |
| 405 | `METHOD_NOT_ALLOWED` | Wrong method |
| 413 | `BODY_TOO_LARGE` | Over 96 KiB |
| 422 | `VALIDATION_ERROR` | Schema failure; `details` may be present |
| 429 | `RATE_LIMITED` | Token bucket exhausted |
| 500 | `INTERNAL_ERROR` | Unhandled server error |

### 1.5 Limits

- Body: 96 KiB (pre-checked `content-length` and post-read length).
- Rate: 60 requests/minute per client key, per instance.
- Client key: first `x-forwarded-for` address, else `x-real-ip`, else `local`.
- No authentication, no per-key quota, no tenant isolation.
- Algorithmic bounds are documented per endpoint.

## 2. Health

### `GET /api/v1/health`

```json
{
  "status": "ok",
  "platform": "rivicq-protocol",
  "version": "0.1.0",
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
| `attributes` | array | Yes | 1–16 `{ name, value }`; unique names |
| `attributes[].name` | string | Yes | 1–64; `^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$` |
| `attributes[].value` | string / number / boolean | Yes | string ≤200; finite number |
| `schema` | string | No | ≤80 chars |

**Response**

```json
{
  "credential": { "type": "RivicQSelectiveDisclosureCredential", "version": 1, "…": "…" },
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

## 10. Credential verification

### `POST /api/v1/credentials/verify`

Verifies a selective-disclosure presentation.

**Body**

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `presentation` | object | Yes | From `createCredentialPresentation` |
| `nonce` | string | Yes | 8–128 chars; verifier challenge |

Checks performed:

1. Credential type and version.
2. Issuer public key against the deployment allowlist (`RIVICQ_TRUSTED_ISSUER_KEYS`, default demo issuer).
3. Issuer ECDSA signature over canonical credential JSON.
4. Each disclosed attribute recomputes to a leaf included in the signed root; duplicates and unknown names rejected.
5. Holder Schnorr proof over the message binding credential digest, disclosed set and nonce.
6. `presentation.nonce === nonce`.

**Response:** verification envelope plus `disclosed` and `issuer` on success. A mismatched nonce returns `valid: false` with a nonce-binding reason.

## 11. Examples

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

## 12. Versioning and compatibility

- API version is in the path (`/api/v1`).
- Fields may be added to responses within v1; clients must ignore unknown fields.
- Removed or renamed fields require a new major path.
- Algorithm and artifact `version` fields are independent of the platform version.
- No deprecation policy has been exercised yet; assume evaluation-grade stability.

## 13. What this API is not

- Not an identity provider.
- Not a certificate authority.
- Not a compliance oracle.
- Not an audit log (nothing is persisted).
- Not an authorisation boundary (no auth).
- Not an on-chain gateway.
