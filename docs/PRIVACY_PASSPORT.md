# Privacy Passport

**Applies to:** v0.2.0-pilot.1
**Status:** Experimental — local simulation with public demo issuers
**Route:** `/passport`
**Guided UI:** eight-step workbench with four scenarios, structural preflight checks and an optional single-use server challenge
**Core:** `packages/core/src/passport.ts`
**API:** `/api/v1/passport/*`

## 1. What it is

A Privacy Passport is a leveled, holder-bound credential with three independent mechanisms:

1. **Issuer attestations** over a Merkleized claims root (ECDSA secp256k1).
2. **Selective disclosure** — holders reveal only chosen attribute openings.
3. **Issuer-bound predicate proofs** — threshold statements (`≥`/`≤`) proven in zero knowledge over Pedersen commitments created at issuance.

Presentations are bound to the passport, disclosed set, predicate statements and a verifier nonce through a Schnorr holder proof. Level 3 additionally carries a sealed-claims reference produced by the confidential-compute module.

> Demo passports are signed by **public deterministic demo issuer keys**. Anyone can mint them. They demonstrate the mechanism, not real-world identity, KYC, eIDAS, government identity or revocation.

## 2. Levels

| Level | Name | Issuer attestations | Predicate proofs | Distinct claims | Sealed claims | Max validity |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Pseudonymous | 0 | 0 | 0 | No | 365 days |
| 1 | Verified | ≥ 1 | 0 | 0 | No | 365 days |
| 2 | Advanced | ≥ 1 | ≥ 1 | ≥ 1 | No | 365 days |
| 3 | Sovereign | ≥ 2 distinct | ≥ 2 | ≥ 2 | Required | 365 days |

The policy is data, not UI copy: `PASSPORT_LEVEL_POLICIES` in core and `GET /api/v1/passport/issue-demo` responses return the policy used. Level 3 requires distinct issuer keys and distinct predicate claims.

| Level 0 | Level 3 |
| --- | --- |
| Holder DID, self-asserted claims, no issuer signature | Two issuer attestations, two issuer-bound range proofs, sealed-claims reference |

## 3. Document model

### 3.1 Public passport

```json
{
  "type": "RivicQPrivacyPassport",
  "version": 1,
  "id": "pp_…",
  "level": 2,
  "holderDid": "did:key:z…",
  "holderPublicKey": "0x02…",
  "issuedAt": "2026-12-10T00:00:00.000Z",
  "expiresAt": "2026-12-17T00:00:00.000Z",
  "claimsRoot": "0x…",
  "claimNames": ["fullName", "country", "age", "incomeK", "membershipTier"],
  "predicateCommitments": [
    { "name": "age", "commitment": "0x02…", "bits": 8 },
    { "name": "incomeK", "commitment": "0x02…", "bits": 8 }
  ],
  "attestations": [
    { "issuer": "did:demo:rivicq-demo-issuer", "issuerPublicKey": "0x02…", "signature": "0x…" }
  ],
  "schema": "rivicq.privacy-passport.v1",
  "purpose": "demo"
}
```

`attestations` sign a canonical body that includes the level, claims root, claim names, predicate commitments, holder DID, schema, purpose and validity window. Changing any of those invalidates every issuer signature.

### 3.2 Holder vault (private)

```json
{
  "attributes": [
    {
      "name": "age",
      "value": "36",
      "salt": "0x…",
      "pathElements": ["0x…"],
      "pathIndices": [0]
    }
  ],
  "predicates": [
    { "name": "age", "value": "36", "blinding": "0x…", "bits": 8 }
  ],
  "warning": "…"
}
```

The vault contains every attribute value, Merkle salt/path and predicate blinding. It must stay in the holder client and must never be uploaded wholesale.

### 3.3 Presentation

```json
{
  "algorithm": "rivicq-privacy-passport-v1",
  "version": 1,
  "passport": { "…": "…" },
  "disclosed": [{ "name": "country", "value": "DE", "salt": "0x…", "pathElements": [], "pathIndices": [] }],
  "predicates": [
    { "claim": "age", "operator": "gte", "threshold": "18", "bits": 8, "proof": { "…": "…" } }
  ],
  "nonce": "verifier-challenge-…",
  "holderProof": { "…": "…" }
}
```

Undisclosed values, salts, blindings and predicate differences never leave the holder client.

## 3.4 Guided presentation and challenge binding

The workbench separates holder controls from verifier controls. Preflight checks cover structure, level, disclosure, predicate statements and nonce equality; they are not the authoritative verdict. The authoritative verdict comes from `verifyPrivacyPassportPresentation` locally or `/api/v1/passport/verify`.

For a server-tracked verification, request `POST /api/v1/challenges`, create the presentation with the returned nonce, then send `challengeId` with the verification request. A challenge is consumed on the first attempt, including a failed attempt, and is scoped to one endpoint flow. Challenge records are per-instance memory and are not a shared replay service.

## 4. Predicate mechanism

At issuance, for each predicate attribute the issuer:

1. Parses the non-negative integer value.
2. Creates a Pedersen commitment `C = v·G + b·H` and stores `C` in the signed passport.
3. Stores the opening `(v, b, bits)` only in the holder vault.

At presentation, for a statement `v ≥ t` or `v ≤ t`:

1. The holder computes `d = v − t` (or `t − v`), requiring `d ≥ 0`.
2. The range proof is created over `d` with blinding `b` (or `−b`) and a context binding passport id, claim, operator, threshold, bits and nonce:
   `context = H(passportId‖claim‖operator‖threshold‖bits‖nonce)`.
3. The verifier checks the CDS94 range proof and the commitment relation:
   - `gte`: `C − proofCommitment == t·G`
   - `lte`: `C + proofCommitment == t·G`

The relation proves the proof is about the issuer-attested commitment, not a substituted one. The range proof bounds `d`; the relation converts that into a threshold statement. Because `b`/`−b` must fit the scalar field, `lte` uses the negated blinding.

Limits: attributes must be non-negative integers, `bits` is 1–16, at most 8 predicate attributes, and the distance from the threshold must fit in `bits`.

## 5. Verification pipeline

`verifyPrivacyPassportPresentation(presentation, options)` checks, in order:

1. Presentation algorithm/version and passport type/version.
2. Level-specific policy: validity window, attestation count, predicate commitment count.
3. Holder DID binds `holderPublicKey`.
4. Passport is not issued in the future (60 s clock skew) and not expired.
5. Every issuer attestation has a distinct key and a valid ECDSA signature over the canonical passport body.
6. Every attestation key is in the verifier's trusted set (when supplied).
7. Required level is met (when supplied).
8. Presentation nonce is well-formed and equals `expectedNonce` (when supplied).
9. Each disclosed attribute recomputes its leaf and Merkle inclusion proof against the signed `claimsRoot`; duplicate/unknown names are rejected.
10. Each predicate proof verifies under the nonce-bound context and is bound to the attested commitment; `bits` must match; each claim is presented once.
11. Level 3 has ≥ 2 distinct predicate claims.
12. The holder Schnorr proof verifies over the presentation message.

Failure returns `valid: false` with a human-readable `reason`; it never throws through the API.

## 6. Sealed-claims reference (Level 3)

Level 3 passports must carry a `confidential` reference:

```json
{
  "algorithm": "rivicq-arcium-sealed-envelope-v1",
  "sessionId": "…",
  "digest": "…",
  "envelope": { "…": "…" }
}
```

`POST /api/v1/passport/issue-demo` seals claim names, holder public key and purpose to the local enclave and embeds the envelope. Verification checks the reference structure and that an envelope is present (`envelopeVerified: envelope !== undefined`); it does **not** decrypt the envelope or evaluate its expiry during passport verification. Opening requires the enclave private key and is a separate confidential-compute operation. This is a reference to sealed claims, not proof of their contents.

## 7. API

### 7.1 `POST /api/v1/passport/issue-demo`

**DEMO ONLY**, `x-rivicq-demo: true`. Uses public deterministic issuer keys.

| Field | Type | Required | Bounds |
| --- | --- | --- | --- |
| `level` | integer | Yes | 0–3 |
| `holderPublicKey` | string | Yes | compressed secp256k1 point |
| `holderDid` | string | No | must match the derived did:key |
| `attributes` | array | Yes | 1–32 `{ name, value }`; unique names |
| `predicateAttributes` | array | For L2/L3 | ≤ 8 `{ name, bits }`; name must be a non-negative integer attribute; bits 1–16 |
| `purpose` | string | No | ≤ 128 chars |
| `expiresInDays` | integer | No | 1–365; defaults to policy maximum |
| `schema` | string | No | ≤ 80 chars |

Response: `passport`, `vault`, `levelPolicy`, `warning`, `requestId`, `engine`. The vault is private witness material.

Level requirements enforced by core: L2/L3 need at least one predicate commitment; L3 needs two issuer attestations and a confidential reference. The demo route supplies two issuers for L3 and seals the claims reference.

### 7.2 `POST /api/v1/passport/verify`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `presentation` | object | Yes | from `presentPrivacyPassport` |
| `nonce` | string | Yes | 8–128 chars; must equal `presentation.nonce` |
| `requiredLevel` | integer | No | 0–3; verifier's minimum |

Response: verification envelope plus `level`, `levelName`, `holderDid`, `disclosed`, `predicates[]`, `issuers[]` and `confidential` when present.

The server trusts `RIVICQ_TRUSTED_ISSUER_KEYS` when set; otherwise both public demo issuer keys. There is no issuer discovery, status check or revocation.

## 8. SDK

```ts
const issuer = await client.issueDemoPassport({
  level: 2,
  holderPublicKey,
  attributes: [
    { name: 'country', value: 'DE' },
    { name: 'age', value: '36' },
    { name: 'incomeK', value: '72' },
  ],
  predicateAttributes: [
    { name: 'age', bits: 8 },
    { name: 'incomeK', bits: 8 },
  ],
  purpose: 'age-gate',
});

const presentation = presentPrivacyPassport({
  passport: issuer.passport,
  vault: issuer.vault,
  holderPrivateKey: holder.privateKey,
  disclose: ['country'],
  predicates: [{ claim: 'age', operator: 'gte', threshold: 18 }],
  nonce,
});

const check = await client.verifyPassport(presentation, nonce, 2);
```

Local verification is also available: `verifyPrivacyPassportPresentation(presentation, { trustedIssuers, expectedNonce, requiredLevel })`.

## 9. Trust and privacy properties

| Property | Status |
| --- | --- |
| Holder cannot alter claims without invalidating issuer signatures | Yes |
| Verifier learns only disclosed values and boolean predicate outcomes | Yes |
| Predicate proofs cannot be replayed across nonces or claims | Yes (context binding) |
| Predicate proofs cannot be moved between commitments | Yes (commitment relation) |
| Issuer set is explicit and allowlisted by the verifier | Yes |
| Real identity assurance | **No** (demo issuers) |
| Revocation / status list | **No** |
| Issuer key rotation / lifecycle | **No** |
| Protection against a compromised issuer key | **No** |
| Sealed-claims contents verified during passport verification | **No** (reference only) |

## 10. Non-goals and limitations

- Not a government identity, eIDAS notification, KYC provider or attribute authority.
- No revocation, expiry status endpoint, OCSP/CRL equivalent or trust-list resolution.
- No issuer onboarding, HSM/KMS custody, rotation or audit trail.
- The demo issuer algorithm and both quorum keys are public and deterministic.
- No unlinkability guarantee: presentations sharing a passport id are linkable; pairwise identifiers are roadmap work.
- Predicate proofs require non-negative integer claims within 16 bits.
- Sealed-claims references are not decrypted during passport verification.

These limitations apply to the public Privacy Passport flow described here. The separate enterprise control plane (`docs/ENTERPRISE_PLATFORM.md`) adds organisation-scoped RBAC, persistent SQLite/D1 storage, issuer key sealing/rotation, credential revocation via signed status lists, an append-only application audit trail and an evidence-backed **self-assessment** compliance report. It does not change the cryptographic properties or the non-goals above, and its compliance report is not a certification or independent audit.

## 11. Related documents

- `ARCIUM_CONFIDENTIAL_COMPUTE.md`
- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `KNOWN_LIMITATIONS.md`
- `API_REFERENCE.md`
