# Legacy Protocol Audit (`crosschain-hub/`)

**Date:** 2026-12-08
**Target:** Legacy prototype in `crosschain-hub/` of `RivicQ/rivicq-protocol`
**Auditor:** RivicQ internal engineering (static review)
**Classification:** Internal. Not a third-party audit or certification.

## 1. Purpose

Before building the v0.1.0 platform, the existing repository was reviewed to determine whether its protocol claims were substantiated. This document records the findings with file/line evidence. It exists so that current and future teams do not mistake the legacy prototype for a working cryptographic system.

The new platform (`packages/core`, `packages/sdk`, `apps/web`) is a separate implementation and is not based on the code audited here.

## 2. Scope and method

Inspected:

- `crosschain-hub/ui/src/lib/zkproof.ts`
- `crosschain-hub/ui/src/lib/*` (crypto and wallet helpers)
- `crosschain-hub/src/lib.rs` (Solana program scaffolding)
- `crosschain-hub/src/eidas.rs`
- `crosschain-hub/offchain/src/**`
- `crosschain-hub/offchain/src/__tests__/zkproof.test.ts`, `services.test.ts`
- Repository README and licensing files

Method: static reading, grep for randomness/verification patterns, review of tests and README claims. No dynamic exploitation of a deployed legacy system was performed.

## 3. Findings

### A-01 — “Zero-knowledge proofs” are random hex strings (critical)

`crosschain-hub/ui/src/lib/zkproof.ts` builds its “proof” as arrays of random hex characters:

```ts
// lines 80, 86, 91, 97
Math.floor(Math.random() * 16).toString(16)
```

The generator returns `mockProof` (line 107). Verification only checks array presence:

```ts
// line 111
return proof.pi_a.length > 0 && ...
// line 183
return rangeProof.proof.pi_a.length > 0;
```

Consequences:

- Proofs are not sound; anything with a non-empty `pi_a` “verifies”.
- Proofs are not zero knowledge; there is no statement, witness or relation.
- `Math.random()` is not a cryptographic RNG and is unsuitable for any security purpose.
- Names such as `pi_a`, `pi_b`, `pi_c` imitate Groth16 output without Groth16.

### A-02 — “MiMC” is XOR, not MiMC (critical, if used)

`crosschain-hub/ui/src/lib/zkproof.ts`:

```ts
// line 49
let state = key ^ seed;
// line 53
state = state ^ (inputs[i % inputs.length] ?? 0n);
// line 54
state = key ^ state;
```

XOR over field elements is linear and trivially invertible. It is not the MiMC permutation, provides no algebraic hardness, and is not circomlib-compatible. No proof built on this primitive can claim MiMC-based security.

### A-03 — “ECIES” is XOR with a repeated key (critical)

```ts
// line 325
ciphertext[i] = plaintext[i] ^ ephemeralPrivateKey[i % 32];
// line 340
plaintext[i] = ciphertext[i] ^ privateKey[i % 32];
```

This is a repeating-key XOR, not ECIES. It provides no confidentiality against known-plaintext analysis and no integrity. There is no ECDH-derived key, no KDF, no AEAD, no IV handling.

### A-04 — Solana program declares the SPL Token program ID (high)

`crosschain-hub/src/lib.rs:27`:

```rust
solana_program::declare_id!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
```

This is the SPL Token program address, not a unique RivicQ program ID. Consequences:

- Wrong program identity and ambiguous on-chain ownership.
- Any deployment/build tooling that assumes the ID will misidentify the program.
- A collision with a core ecosystem program is operationally dangerous.

### A-05 — eIDAS “verification” ignores signatures (high)

`crosschain-hub/src/eidas.rs` contains data structures and functions with names such as `validate_certificate` and `verify_qualified_signature`. The implementation:

- checks a `qscd` boolean,
- compares `not_before` against the constant `10000000000i64` and `not_after` against `1000000i64`,
- requires a non-zero timestamp,
- returns `Ok(true)`,

and the data argument is `_data` — unused. No signature bytes are cryptographically verified, no certificate chain is validated, no trust store is consulted. These are field-shape checks behind compliance-sounding names.

### A-06 — Licensing conflict (high)

The legacy README describes an MIT open-source project while also describing proprietary enterprise functionality. The only license file in the audit scope was inside `crosschain-hub/` and is inconsistent with the root. This creates legal ambiguity for anyone reusing the code.

Resolution for v0.1.0:

- New platform code: MIT (`LICENSE`).
- Legacy `crosschain-hub/`: proprietary enterprise terms (`LICENSE-ENTERPRISE`).
- Third-party notices: `LICENSE-NOTICE`.
- The legacy prototype is not relicensed by the root MIT license.

### A-07 — Tests assert the mocks (medium)

`crosschain-hub/offchain/src/__tests__/zkproof.test.ts` checks that fields exist and that `verifyTransferProof` returns `true` for a randomly generated “proof”. It does not test soundness, witness secrecy, tamper resistance or negative cases. Passing tests therefore provide no cryptographic assurance.

### A-08 — README overclaims (medium)

The legacy README and UI text claim capabilities including Groth16 zk-SNARKs, post-quantum readiness, production compliance (GDPR/eIDAS/BaFin) and real zero-knowledge transfers. The code does not substantiate these claims. Such statements must not be reused in product, sales or investor material.

### A-09 — On-chain and auxiliary code is unaudited and disconnected (medium)

Repository also contains Solana/EVM scaffolding, Arcium and eIDAS/off-chain modules, Docker/Helm/Terraform for a different deployment, and enterprise-only containers. There is no coherent build, test or trust story across them. None of it is wired into the v0.1.0 platform.

### A-10 — No reproducible security evidence (low/medium)

No audit reports, reproducible benchmarks, vectors or external review artifacts were found. Claims of production readiness are therefore unsupported.

## 4. Impact assessment

If the legacy prototype were presented as a finished protocol:

- “Verified” transfers could be forged trivially (A-01).
- Encrypted payloads could be recovered with standard cryptanalysis (A-03).
- Hash commitments could be inverted algebraically (A-02).
- On-chain identity is ambiguous/incorrect (A-04).
- Compliance statements would be unsupported (A-05, A-08).
- Customers could rely on nonexistent security guarantees.

Severity of the aggregate: **critical**. The legacy prototype must not be deployed, marketed or integrated as a security product.

## 5. Remediation decision

1. **Quarantine.** `crosschain-hub/` remains in the repository for provenance only. It is marked legacy in documentation and excluded from the new build, CI and Docker image.
2. **Replace, don’t patch.** v0.1.0 implements real primitives (Schnorr, Pedersen CDS94 range proofs, Poseidon Merkle, ECIES P-256/HKDF/AES-GCM) in `packages/core` with strict parsing and negative tests.
3. **Correct the claims.** Product copy states “Release Candidate”, “no third-party audit”, “demo issuer”, and “no Groth16”.
4. **Resolve licensing.** Separate MIT and enterprise terms; publish notices.
5. **Keep the evidence.** This document and the legacy code remain available so the history is auditable.

## 6. What the new platform does differently

| Legacy behaviour | v0.1.0 platform |
| --- | --- |
| Random hex “proofs” | Algebraic Schnorr proofs with recomputed challenges |
| Length-only verification | Strict parsing plus equation and structure checks |
| XOR “MiMC” | Poseidon Merkle (used) and an explicitly experimental MiMC (unused) |
| XOR “ECIES” | P-256 ECDH + HKDF-SHA-256 + AES-256-GCM |
| SPL Token program ID | No on-chain program in this product |
| eIDAS field checks | No eIDAS or compliance claims; credential issuer is explicitly demo |
| README overclaims | Honest status labels, limitations and audit disclosure |
| Ambiguous licensing | MIT platform + enterprise legacy + notices |

## 7. Residual risk and follow-up

- The legacy directory still exists and could be mistakenly deployed. Mitigation: documentation, CI exclusion, new root Dockerfile, and this audit.
- Historical releases or forks may still carry the old claims. Mitigation: release notes and notices.
- No external audit has reviewed either the legacy code or the new platform. Plan: commission an independent audit before production trust decisions.
- The new platform must not inherit legacy branding statements (Groth16, post-quantum, certified compliance) anywhere in UI, docs, decks or metadata. A repository search must be run before each release.

## 8. Verification checklist for maintainers

Before any release, confirm:

- [ ] `crosschain-hub/` is unchanged except for legacy labelling.
- [ ] No new code imports from `crosschain-hub/`.
- [ ] Root `Dockerfile` builds only `apps/web` and `packages/*`.
- [ ] CI ignores legacy Rust checks except an explicitly manual legacy workflow.
- [ ] No repository text claims an audit, Groth16, post-quantum security or certification.
- [ ] `LICENSE`, `LICENSE-ENTERPRISE` and `LICENSE-NOTICE` are consistent with the README and legal page.

## 9. Related documents

- `SECURITY_REVIEW.md` (new platform)
- `KNOWN_LIMITATIONS.md`
- `SECURITY_MODEL.md`
- `PRODUCT_OVERVIEW.md`
