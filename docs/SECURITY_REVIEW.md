# Internal Security Review — v0.2.0-pilot.1

> Historical sections below retain v0.1.0-rc.1 evidence and test counts. The v0.2 controlled pilot adds challenge lifecycle tests, guided-workflow preflight tests and benchmark harnesses; see the addendum at the end.

**Date:** 2026-12-10
**Reviewers:** RivicQ internal engineering
**Status:** Internal review only. **This is not a third-party security audit.**
**Scope:** New platform code (`packages/core`, `packages/sdk`, `apps/web`). Legacy `crosschain-hub/` is covered separately by `PROTOCOL_AUDIT.md` and was not remediated.

## 1. Objectives

1. Confirm that shipped cryptography performs the stated operations and is not simulated.
2. Review strict parsing and negative-path behaviour for each verifier.
3. Check the witness boundary: no private key, range value, blinding or vault accepted by the API.
4. Review API error handling, logging and rate limiting for accidental data exposure.
5. Identify gaps that block production use and record them honestly.

## 2. Method

- Manual code review of every module in `packages/core`.
- Manual review of all `/api/v1` route handlers, shared wrapper, logger, rate limiter and issuer configuration.
- Review of client components that handle witnesses.
- Automated positive and negative tests via Vitest (106 tests across the workspaces in v0.2.0-pilot.1; historical 57- and 71-test counts are preserved in earlier sections).
- TypeScript strict-mode type checking across the web app and core.
- Adversarial manual exercises: modified messages, keys, challenges, branch shares, commitments, leaves, roots, paths, nonces and credential values.
- Build verification of the Next.js application.

The review did not include formal verification, fuzzing at scale, differential testing against another implementation, timing analysis or dependency source audit.

## 3. Summary

| Area | Result |
| --- | --- |
| Real cryptography vs simulation | Pass. All implemented algorithms execute real curve/field/hash operations. |
| Strict parser behaviour | Pass with notes. Negative paths tested. |
| Witness boundary | Pass for API. Demo issuance returns a vault by design; documented. |
| Logging | Pass. No bodies; sensitive-key redaction present. |
| Error handling | Pass with notes. Reasons are bounded and safe. |
| Rate limiting | Implemented; per-instance by default, optional shared Redis/Valkey. |
| Authentication | API-key/OIDC gate on eIDAS and TON routes; core demo API public. |
| Auditability | No external audit. Tests only. |

No critical vulnerabilities were identified in the reviewed surface during this internal review. This statement is not a warranty and carries the limits of an internal, time-boxed process.

## 4. Findings and disposition

### F-01 — Zero-scalar multiplication threw instead of producing the identity

- **Severity:** Medium (correctness)
- **Location:** `packages/core/src/pedersen.ts`
- **Issue:** The underlying secp256k1 library rejects multiplication by zero. Range proofs and commitment code legitimately multiply by zero in edge paths, causing thrown errors.
- **Fix:** Central `mulPoint` helper maps scalar 0 (mod n) to the point at infinity and delegates otherwise.
- **Status:** Fixed; covered by tests.

### F-02 — ECDSA verification argument encoding

- **Severity:** Medium (correctness)
- **Location:** `packages/core/src/credentials.ts`
- **Issue:** Credential signature verification initially passed a signature object rather than raw compact bytes to the curve implementation, producing unreliable verification.
- **Fix:** Parse compact signature and pass `toCompactRawBytes()`; validate the 64-byte compact format before parsing.
- **Status:** Fixed; valid and tampered credentials tested.

### F-03 — WebCrypto `BufferSource` typing rejected by strict TypeScript

- **Severity:** Low (build correctness)
- **Location:** `packages/core/src/encoding.ts`, `ecies.ts`
- **Issue:** `Uint8Array` values were not accepted directly by strict WebCrypto typings in the build environment.
- **Fix:** `toArrayBuffer` helper creates a clean `ArrayBuffer` for IV, AAD, salt, info and plaintext.
- **Status:** Fixed.

### F-04 — Demo issuance route accepted a stray undefined issuer key

- **Severity:** Low (code hygiene; potential confusion)
- **Location:** `apps/web/src/app/api/v1/credentials/issue-demo/route.ts`
- **Issue:** A leftover `issuerPublicKey: undefined as never` cast existed from an earlier signature shape.
- **Fix:** Removed. Issuance uses the explicit demo issuer private key and derives the public key internally.
- **Status:** Fixed.

### F-05 — Credential nonce binding required two layers

- **Severity:** High if missing
- **Location:** API credential verification
- **Issue:** Core presentation verification binds the presentation’s own nonce into the holder proof, but a verifier must also ensure that nonce equals the challenge the verifier issued. Otherwise a presentation could be replayed with the holder’s chosen nonce.
- **Fix:** The API requires a separate `nonce` field and checks `presentation.nonce === nonce` in addition to cryptographic verification. The UI generates a fresh nonce per presentation and demonstrates failure when a different nonce is used.
- **Status:** Fixed; tested manually and in UI. Multi-use verifier nonce issuance is still not a stateful service.

### F-06 — Issuer trust was implicit

- **Severity:** High if omitted
- **Location:** `apps/web/src/lib/server/config.ts`
- **Issue:** Credential verification without an allowlist would accept any self-signed issuer key.
- **Fix:** `trustedIssuerKeys()` reads `RIVICQ_TRUSTED_ISSUER_KEYS` and defaults to the demo issuer only. Verification passes the allowlist explicitly. The protocol metadata endpoint exposes the trust-policy source.
- **Status:** Fixed by design. Production issuer lifecycle remains a gap.

### F-07 — Diagnostic fields in range verifier could be undefined

- **Severity:** Low (response hygiene)
- **Location:** `packages/core/src/range.ts`
- **Issue:** Some failure paths returned optional fields inconsistently.
- **Fix:** Optional fields are only included when defined; failure reasons are bounded.
- **Status:** Fixed.

### F-08 — UI used a non-existent spacing utility

- **Severity:** Low (build/UX)
- **Location:** UI components
- **Issue:** `h-9.5` was not a valid Tailwind class.
- **Fix:** Replaced with explicit `h-[38px]`.
- **Status:** Fixed.

### F-09 — Strict input bounds on Merkle and credentials

- **Severity:** Medium (DoS)
- **Location:** Core and API schemas
- **Observation:** Merkle depth is limited (1–16 core, API build caps 256 leaves), path lengths are bounded, attribute counts are bounded (1–32 core, 1–16 API issuance), and message/context lengths are capped.
- **Status:** Implemented. Fuzzing and worst-case CPU profiling are still recommended.

### F-10 — CSP and HSTS

- **Severity:** Medium (defence in depth)
- **Location:** `apps/web/next.config.mjs`
- **Observation:** Production responses now include CSP, HSTS, nosniff, frame denial, referrer policy, permissions policy, COOP/CORP and related headers. A nonce-based CSP was tested first but blocked Next.js prerendered pages, so the shipped CSP allows inline scripts.
- **Status:** Fixed with documented residual risk. Replace `'unsafe-inline'` with hashes/nonces if the rendering model changes; enforce edge WAF/DDoS controls in deployment.

### F-11 — Rate limiter and proxy trust

- **Severity:** Medium (availability/abuse)
- **Location:** `apps/web/src/lib/server/rate-limit.ts`
- **Observation:** A Redis/Valkey Lua token bucket is now available when `RIVICQ_REDIS_URL` is set; client identifiers are hashed before storage and failures fall back to bounded in-memory buckets. Client identity still depends on forwarding headers, which must be overwritten by a trusted proxy.
- **Status:** Shared-limiter path fixed and verified against local Redis 8.12.2. Trusted-proxy configuration remains a deployment requirement; Cloudflare Workers remain per isolate.

### F-12 — Authentication and authorisation

- **Severity:** High (deployment scope)
- **Location:** External-service routes (`eidas/validate`, `web3/ton/account`)
- **Observation:** API-key and OIDC bearer authentication now gate expensive external-service routes when `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL=true` or auth is configured. API keys use constant-time digest comparison; OIDC validates issuer, audience, JWKS, expiry and scope. The core demo/verification API remains public and there is still no RBAC, tenant isolation or per-key quota.
- **Status:** Partially fixed. Enable the gate in production; do not treat the demo API as an authorisation boundary.

## 5. Test coverage at review time

Core test files:

- `packages/core/src/primitives.test.ts` — field canonicalisation, Poseidon/MiMC sanity, commitment openings, Merkle construction/inclusion/tamper.
- `packages/core/src/protocol.test.ts` — knowledge proofs (valid, wrong message/key/response/challenge), range proofs (valid, tampered branch, wrong context), ECIES (round trip, wrong key, AAD tamper), credentials (issuance, selective disclosure, wrong holder, tampered value, nonce binding, issuer allowlist).
- `packages/core/src/arcium.test.ts` — sealed envelope round trip, tamper, expiry, context, execution receipts, share validation and reconstruction.
- `packages/core/src/passport.test.ts` — levels 0–3, policy enforcement, selective disclosure, predicate tamper, nonce, issuer trust, expiry and sealed-claims reference.
- `packages/core/src/standards.test.ts` — DID, BSI policy and TON address cases.

Web test files:

- `apps/web/src/lib/server/auth.test.ts` — public/required auth modes, fail-closed configuration, API-key headers and bearer tokens, invalid credentials.
- `apps/web/src/lib/server/rate-limit.test.ts` — burst/per-client buckets in the in-memory fallback.

Result: **57 tests passing** (50 core + 7 web) after standards, hardening, passport and confidential-compute additions (26 at original review time). The suite is deliberately negative-path heavy, but it is not exhaustive. There is no property-based fuzzing, mutation testing or browser end-to-end automation in this release.

## 6. Manual tamper evidence

The following were exercised manually through the UI and API:

| Tamper | Observed |
| --- | --- |
| Edit proof message | Rejected |
| Edit embedded challenge | Rejected |
| Edit range branch share | Rejected with branch reason |
| Change Merkle leaf/root/sibling | Rejected |
| Change disclosed credential value | Rejected |
| Use a different verifier nonce | Rejected |
| Wrong ECIES recipient key | Rejected |
| Malformed point/scalar | Rejected with parse error |
| Oversize body | 413 |
| Wrong method | 405 |

## 7. Open items before production

1. Independent third-party audit of core and API.
2. Replace CSP inline scripts with nonces/hashes; enforce WAF/DDoS controls.
3. Authorisation, tenant isolation and per-key quotas; keep the external-route gate enabled.
4. Trusted-proxy configuration and edge-authoritative rate limits (Redis is implemented).
5. Production issuer key management, revocation and schema governance.
6. Persistent, privacy-reviewed audit logging and retention policy.
7. Browser end-to-end tests and fuzzing for parsers.
8. Timing and side-channel assessment for high-assurance contexts.
9. Removal or hard disablement of demo issuance in production builds.
10. Incident response, key compromise and rollback runbooks.

## 8. Review conclusion

The v0.2.0-pilot.1 controlled pilot implements real cryptography for its scoped statements and enforces a witness boundary in the API. It is suitable for evaluation, demos and controlled integration pilots. It is **not** suitable for production trust decisions until the open items above — above all, an independent audit — are closed.

## 10. Post-review dependency remediation (release verification)

After the internal review, `npm audit --omit=dev` revealed critical and high advisories affecting the previous stack (Next.js 14.2.35, its nested PostCSS, and Zod 3.x). The following remediation was performed before release verification:

| Change | From | To |
| --- | --- | --- |
| Next.js | 14.2.35 | 16.5.1 |
| React / React DOM | 18.3.1 | 19.3.1 |
| Zod | 3.24.x | 4.6.7 |
| ESLint | 8.x (`next lint`) | 10.16.0 (flat config) |

Additional adjustments:

- `z.record(z.unknown())` updated to `z.record(z.string(), z.unknown())` for Zod 4.
- Dynamic docs route `params` updated to the async Promise form required by Next.js 16.
- ESLint migrated to `eslint.config.mjs`; `next lint` was removed in Next.js 16.
- TypeScript `jsx` set to `react-jsx` by the Next.js 16 build; no behavior change.

Verification after remediation:

- `npm run typecheck` — passes across all workspaces.
- `npm run test:all` — 57 tests passing (50 core + 7 web).
- `npm run lint` — passes.
- `npm run build` — passes (Next.js 16.5.1, 18 API routes); OpenNext Cloudflare build passes.
- `npm audit --omit=dev --audit-level=high` — 0 vulnerabilities.
- Runtime smoke: health, docs and studio routes return 200; malformed proof returns `valid: false`.
- Container build and scan: **not verified** (Docker daemon unavailable in the release environment).

Residual dependency caveats:

- Container scanning (Trivy) and SBOM generation are configured in CI but have not run on a published image.
- The dependency upgrade was not independently audited.
- CSP/HSTS are implemented; the CSP inline-script allowance remains a residual risk (F-10).

## 11. Post-review standards additions

The following surfaces were added after the original review:

- **DID (`did:key`).** Strict base58btc/multicodec parsing, canonical point validation, DID document construction, did:web identifier construction, and credential `holderDid` binding. Added positive and tamper tests. Residual risk: no HTTP resolver, key rotation or DID hosting.
- **eIDAS connector.** Bounded external proxy with timeout, response size cap and explicit 503 when unconfigured. Residual risk: upstream service trust and interpretation; RivicQ performs no local trust-list or qualified-signature validation.
- **BSI TR-02102 mapping.** Pure policy function with explicit disclaimer. Residual risk: table completeness and drift with BSI revisions; it is not certification.
- **TON/Notcoin.** Local address parsing with CRC16; read-only observation through a public API. Residual risk: public endpoint availability, no ownership proof, no TON Connect verification.
- **Cloudflare Workers.** OpenNext build verified locally; deployment unverified. Residual risk: per-isolate rate limiting and outbound networking configuration.

Verification after these additions:

- `npm run typecheck` — passes.
- `npm run test:all` — 57 tests passing (50 core + 7 web).
- `npm run lint` — passes.
- `npm run build` — 18 API routes.
- `npm run cf:build --workspace @rivicq/web` — OpenNext build completes.
- `GET /api/v1/standards` — 200 with unconfigured eIDAS and Notcoin.
- `POST /api/v1/standards/bsi/check` — returns findings and disclaimer.
- `POST /api/v1/standards/eidas/validate` — 503 `EIDAS_NOT_CONFIGURED`.
- `GET /api/v1/web3/ton/account` — live public TON observation returns `ownershipProven: false`.

## 12. Post-review passport and confidential-compute additions

The following experimental surfaces were added after the original review:

- **Privacy Passport.** Level 0–3 issuance, issuer attestations over a Merkleized claims root, nonce-bound selective disclosure, issuer-bound Pedersen range predicates, level policy enforcement and L3 multi-issuer quorum. Tests cover level policy, tampered disclosures, tampered predicates, untrusted issuers, wrong nonce, expiry and bound-blinding relations. Residual risk: public demo issuers, no revocation/status checks, no issuer lifecycle, and L3 sealed-claims references are checked for structure but not decrypted during passport verification.
- **Arcium-style confidential compute.** ECIES sealed envelopes with AAD/digest policy binding, in-process predicate evaluation, signed execution receipts, Feldman VSS threshold shares and per-instance single-use replay tracking. Tests cover seal/open, ciphertext tamper, expiry/context, receipt tamper, share validation and insufficient-share rejection. Residual risk: demo enclave keys are public; the server process must decrypt; there is no hardware enclave, MPC cluster, third-party attestation or shared replay store; receipts attest signer authorship only.
- **Bound range proofs.** `RangeProofInput.blinding` allows proofs over a pre-created Pedersen commitment; predicate verification checks the commitment relation for both `gte` and `lte`. Residual risk: verifier trust still depends on the issuer attestation over the commitment.

Verification after these additions:

- `npm run typecheck` — passes across all workspaces.
- `npm run test:all` — 57 tests passing (50 core + 7 web).
- `npm run lint` — passes.
- `npm run build` — passes (Next.js 16.5.1, 18 API routes).
- UI routes `/passport` and `/confidential` render and exercise the API endpoints.

## 13. Related documents

- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `KNOWN_LIMITATIONS.md`
- `PROTOCOL_AUDIT.md`
- `GO_LIVE_CHECKLIST.md`
- `STANDARDS_INTEGRATION.md`
- `PRIVACY_PASSPORT.md`
- `ARCIUM_CONFIDENTIAL_COMPUTE.md`


## 12. v0.2.0-pilot.1 addendum

- Added optional single-use server verification challenges (`POST /api/v1/challenges`) with five-minute TTL, endpoint-purpose scoping, timing-safe nonce comparison and consumption on first attempt.
- Challenge storage is per-process memory; the review does not treat it as a shared replay service or multi-replica control.
- Added an in-memory session wallet for the guided credential/passport UI. It is never persisted to localStorage, cookies, IndexedDB or the server, but it is not secure memory and cannot be zeroized reliably.
- Added structural passport preflight checks in the UI. These are explicitly not the authoritative verdict; cryptographic verification remains in protocol core and the API.
- Added core and browser benchmark harnesses. Benchmark success is not a correctness or security test, and timings are not an SLA.
- Current local verification: 106 tests pass (50 core + 35 enterprise + 21 web), typecheck passes, lint passes, production build passes (45 API route handlers: 19 public + 26 enterprise), the GitHub Pages docs build passes, and benchmark reports are generated with documented limitations.
- Remaining critical gaps are unchanged for the public core: independent audit, shared challenge/replay store for `/api/v1`, production issuer lifecycle/revocation, CSP nonce hardening and live deployment validation. The enterprise control plane adds persistent RBAC, tenant isolation, credential revocation and audit, with its own documented limitations in `ENTERPRISE_SECURITY.md`.
