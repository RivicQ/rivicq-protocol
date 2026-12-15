# Product Roadmap

**Applies to:** v0.2.0-pilot.1
**Status:** Directional. No dates are commitments. Items may change after audit findings.

## Guiding principles

1. Real cryptography or clearly labelled absence.
2. Witness minimisation over feature breadth.
3. Independent verification, not platform trust.
4. Honest status labels and limitations.
5. No mixing with CSPM/EaaS or legacy on-chain prototypes.

## Now — v0.2.0-pilot.1 Controlled Pilot

**Goal:** a credible, inspectable guided evaluation release with reproducible evidence.

- [x] Real Schnorr, Pedersen range, Poseidon Merkle, ECIES and selective-disclosure primitives.
- [x] Stateless v1 verification API with optional single-use challenges.
- [x] Redesigned shell, themes, guided credential/disclosure/passport workflows and use cases.
- [x] In-memory session wallet and local settings.
- [x] Core and browser benchmark reports with methodology and limits.
- [x] Internal security review, automated tests and honest limitations.
- [ ] Independent third-party audit.
- [ ] Shared challenge/replay store and trusted-proxy/edge rate limits.

## Next — v0.3 Hardening

**Goal:** safe for broader pilots with real integrators.

- Independent third-party audit of `packages/core` and API; publish findings.
- External-route API-key/OIDC auth is implemented; per-client quotas, RBAC and tenant isolation remain.
- Shared rate limiting (Redis/Valkey) is implemented; trusted-proxy and edge-authoritative limits remain deployment work.
- CSP/HSTS, dependency scanning, SBOM and signed-image workflows are implemented; release execution and WAF rules remain.
- Browser end-to-end suite plus parser fuzzing.
- Better error taxonomy and stable machine-readable reasons.
- SDK npm publication with built artifacts and typed declarations.
- Operator runbook: deployment, rollback, key compromise, incident response.
- Demo issuance disabled or gated outside demo deployments.

## Later — v0.4 Identity and Issuers

**Goal:** production credential trust.

- Production issuer onboarding with schema registry.
- KMS/HSM-backed issuer keys, rotation and separation of duties.
- Credential revocation and status lists.
- Expiry and policy enforcement.
- Shared, multi-replica verification challenge and replay service (the v0.2 challenge store is per-instance).
- Predicate credentials (for example “over 18” or “income above threshold”) using audited circuits or composition patterns.
- Optional issuer transparency log.

## Later — v0.5 Operations and Scale

**Goal:** multi-tenant operational maturity.

- Accounts, organisations, roles and tenant isolation.
- Persistent, privacy-reviewed verification records and export.
- Analytics that never ingest witness data.
- Load testing, capacity model and SLOs.
- Multi-region deployment guidance and data-residency options.
- Accessibility and localisation.

## Research — not committed

- **Post-quantum migration:** evaluate ML-DSA/ML-KEM and hybrid signatures; publish a migration plan. Do not claim quantum safety before shipping and auditing it.
- **Groth16/PLONK:** only with audited circuits, ceremony governance and a clear statement model. No rushed “zk-SNARK” label.
- **On-chain anchoring:** evaluate whether a hash anchor adds real value. The legacy on-chain prototype is not a foundation.
- **Hardware-backed holder keys:** passkeys/secure enclave for holder binding.
- **Formal verification:** model parsers and algebraic relations; explore symbolic proofs.
- **Threshold issuance:** split issuer authority to reduce single-key risk.

## Explicit non-goals

- General-purpose blockchain or token.
- “Compliance certification” marketing without an actual assessment.
- CSPM/EaaS feature absorption.
- Retrofitting the legacy `crosschain-hub` prototype.
- Untraceable anonymous payments.
- Claims of post-quantum security or audited status before evidence exists.

## Dependencies and risks

| Risk | Mitigation |
| --- | --- |
| Audit findings require redesign | Schedule audit before broad adoption; keep scope small |
| Cryptographic misuse by integrators | Strong docs, samples, warnings, stable APIs |
| Demo issuer confusion | Prominent labelling; production issuer programme |
| Rate-limit/DoS exposure | Shared limiter, gateway, quotas |
| Regulatory ambiguity of credential claims | Legal review; no compliance claims |
| Scope creep into unrelated products | Product boundary enforced in docs and deployment |
| Browser performance on low-end devices | Benchmark and cap proof sizes |

## Success measures

For the Controlled Pilot:

- Every shipped algorithm verifies correctly and rejects tampering.
- No unsupported security claims anywhere in the repository.
- External reviewers can run the demo and inspect real artifacts.
- Licensing is unambiguous.

For production:

- Completed audit with no unresolved critical/high findings.
- Auth, revocation and audit logging shipped.
- Operational SLOs measured in staging and production.
- Integrators use range proofs and selective disclosure rather than raw openings.
