# Security Hardening and Cloud Deployment Analysis

**Applies to:** v0.2.0-pilot.1
**Date:** 2026-12-10 (counts refreshed 2026-12-23)
**Status:** Code and manifests implemented and verified locally. No live OpenShift
or Cloudflare deployment has been performed from this repository.
**Scope:** OpenShift/Red Hat stack, Keycloak OIDC, Valkey/Redis rate limiting,
Vault/External Secrets, service-mesh mTLS, supply-chain signing, Cloudflare
edge controls, and the application security headers/auth gates.

> **Controlled-pilot note (v0.2.0-pilot.1):** The deployment and edge-control
> evidence below was gathered during the v0.1.0-rc.1 platform review and remains
> workflow/manifest verification only. The v0.2 controlled pilot does not deploy
> that infrastructure. Application-level evidence for this release is the
> 106-test suite (50 core, 35 enterprise, 21 web), 45 API route handlers
> (19 public `/api/v1` + 26 enterprise `/api/enterprise/v1`), the enterprise
> HTTP/UI smoke runs, local challenge issue/consume/replay checks, and local
> core/browser/enterprise benchmark harness runs.

## 1. Executive summary

This change closes several previously open hardening gaps:

| Gap before | Change now | Verified |
| --- | --- | --- |
| No CSP or HSTS | CSP and HSTS emitted by the app in production | Header smoke test |
| No auth on external-service routes | API-key and OIDC bearer validation for eIDAS/TON routes, fail-closed production config | Unit + HTTP smoke |
| Per-instance rate limiting only | Optional Redis/Valkey shared token bucket with in-memory fallback | Live local Redis test |
| Unsigned images, no SBOM/provenance | Trivy gate, SPDX SBOM, keyless cosign, SBOM attestation, build provenance, CD verification | Workflow review only |
| No Kubernetes deployment bundle | OpenShift Kustomize base/overlays, restricted SCC posture, NetworkPolicy, HPA, PDB, Route, UBI image | `kubectl kustomize` |
| No edge policy | Cloudflare TLS/HSTS automation and WAF/rate-limit checklist | Dry-run only |
| Missing tests for auth/rate limit | 7 web Vitest tests added | `npm run test --workspace @rivicq/web` |

The core protocol behaviour, cryptography, API schemas and honesty statements
are unchanged. No claim of FIPS 140 validation, eIDAS certification, third-party
audit, production readiness or TON ownership proof is added.

## 2. Identity and authentication

### 2.1 API keys

- `RIVICQ_API_KEYS` is a comma-separated list. Keys shorter than 16 characters
  are ignored.
- Presented keys are hashed with SHA-256 and compared to configured hashes with
  `timingSafeEqual`; comparison continues across all configured keys.
- Accepted via `x-api-key` or `Authorization: Bearer <key>`.
- Raw keys are never logged or returned by `/api/v1/standards`.

### 2.2 OIDC / Red Hat build of Keycloak

- `RIVICQ_OIDC_ISSUER`, `RIVICQ_OIDC_AUDIENCE`, optional
  `RIVICQ_OIDC_JWKS_URL`, and `RIVICQ_OIDC_REQUIRED_SCOPE`.
- JWKS is discovered from `/.well-known/openid-configuration` when no explicit
  JWKS URL is supplied; discovery and JWKS responses are size- and time-capped.
- JWT verification checks issuer, audience, expiry and an algorithm allowlist
  (`RS256`, `PS256`, `ES256`, `EdDSA`) with a 5-second clock tolerance.
- A required scope (default `rivicq:verify` in the OpenShift ConfigMap) must be
  present in `scope` or `scp`.
- The bundled Keycloak realm `deploy/openshift/optional/keycloak-realm.json`
  includes a bearer-only API client, a service-account client, the
  `rivicq:verify` client scope and an audience mapper.

### 2.3 Enforcement model

- `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL=true` gate applies to
  `POST /api/v1/standards/eidas/validate` and
  `GET /api/v1/web3/ton/account` only.
- If no API key or OIDC issuer is configured while the gate is enabled, the
  routes fail closed with `503 AUTH_NOT_CONFIGURED`.
- With auth configured, missing credentials return `401 AUTH_REQUIRED`, invalid
  credentials return `401 INVALID_CREDENTIALS`, and a missing scope returns
  `403 INSUFFICIENT_SCOPE`.
- Core demonstration endpoints remain deliberately unauthenticated so the
  public evaluator keeps working. This is not an authorisation boundary for
  real credentials or value-bearing actions.

## 3. Rate limiting

- `RIVICQ_REDIS_URL` enables a shared Redis/Valkey token bucket implemented in a
  single Lua script (atomic refill + consume).
- Client identifiers are SHA-256 hashed before being stored as Redis keys; raw
  IPs are not persisted.
- `RIVICQ_RATE_LIMIT_PER_MINUTE` controls the shared bucket and burst (10-6000,
  default 60).
- Redis connection and command timeouts are 1.5 s, offline queueing is disabled,
  and failures fall back to the per-instance memory limiter with a 30-second
  backoff and one structured warning.
- Live verification: Redis 8.12.2, 10 requests allowed, 11th and 12th returned
  `429`, Redis held one hashed bucket with a TTL.
- Cloudflare Workers do not use this TCP path; leave `RIVICQ_REDIS_URL` unset
  there and enforce the authoritative limit at the edge. The OpenShift bundle
  includes an optional single-node Valkey reference.

## 4. HTTP security headers

Production responses now emit:

- CSP: `default-src 'self'`, `script-src 'self' 'unsafe-inline'`,
  `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`,
  `connect-src 'self'`, `object-src 'none'`, `frame-src 'none'`,
  `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`,
  `upgrade-insecure-requests`.
- HSTS: `max-age=63072000; includeSubDomains; preload`.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` restrictions, `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin`,
  `Origin-Agent-Cluster: ?1`, and `X-Permitted-Cross-Domain-Policies: none`.

Nonce-based CSP was implemented and tested first, but Next.js prerendered pages
do not receive the request nonce, so scripts were blocked. The shipped CSP
therefore uses `'unsafe-inline'` for scripts. This is a real residual XSS
mitigation gap and is documented rather than hidden.

## 5. Supply chain

Release workflow now:

1. Builds the image locally.
2. Scans it with Trivy (`CRITICAL,HIGH`, fail on findings).
3. Generates an SPDX JSON SBOM with Syft.
4. Pushes the scanned image.
5. Signs the digest with keyless cosign using GitHub Actions OIDC and Rekor.
6. Attests the SBOM with cosign.
7. Publishes GitHub build provenance.
8. Uploads the SBOM to the GitHub release.

Promotion workflow verifies the cosign signature and SPDX attestation before
retagging. Weekly OpenSSF Scorecard, Dependabot groups, Gitleaks, CodeQL and the
existing Trivy SARIF job remain in place. The release workflow has not been
executed here; no version tag has been pushed and no GitHub Actions run evidence
is available from this environment. Workflow files are in place, and workflow
secrets are documented in `.github/SECRETS.md`.

## 6. OpenShift / Red Hat bundle

`deploy/openshift` contains a Kustomize base and staging/production overlays:

- UBI 9 Node.js 22 multi-stage image (`Dockerfile.ubi`), non-root user 1001.
- Restricted pod security: `runAsNonRoot`, `RuntimeDefault` seccomp, no
  privilege escalation, all capabilities dropped, read-only root filesystem.
- Service account token not mounted.
- TLS edge Route with HTTP-to-HTTPS redirect.
- Default-deny NetworkPolicy plus explicit ingress from the OpenShift router,
  DNS, Valkey and public HTTPS egress (private ranges excluded).
- 3 replicas in production, rolling update with zero unavailable, PDB, HPA,
  topology spread and probes.
- Secret referenced without `optional`, so missing secrets fail closed.
- Optional Valkey, Vault/External Secrets, Keycloak realm, OSSM STRICT mTLS,
  ServiceMonitor and Kyverno policies.
- `kubectl kustomize` succeeds for both overlays. No cluster apply was run.

## 7. Cloudflare

- OpenNext Workers build passes with the new dependencies and is verified again
  after this change.
- `scripts/cloudflare-harden.mjs --apply` can set Full (strict) TLS, TLS 1.2
  minimum, TLS 1.3, Always Use HTTPS, HSTS, security level, browser check and
  0-RTT off.
- WAF/rate-limit/access/logpush settings require account-specific rules and are
  documented as a checklist; dry-run output is verified.
- Worker rate limiting remains per isolate. Edge rules are the authoritative
  shared limit; Redis is a Node/OpenShift feature in this release.

## 8. Verification evidence

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run test:all` | 106 tests pass (50 core + 35 enterprise + 21 web) |
| `npm run lint` | Pass |
| `npm run build` | Pass, Next.js 16.5.1, 45 API route handlers (19 public + 26 enterprise) |
| `node scripts/build-github-pages.mjs` | Pass, 27 docs + landing/about/404 + 2 diagrams |
| `npm run cf:build --workspace @rivicq/web` | Pass, OpenNext 1.20.20 |
| `kubectl kustomize` production/staging | Pass |
| Header smoke test | CSP, HSTS, COOP/CORP and frame denial present |
| TON route without auth | `401 AUTH_REQUIRED` when auth is required |
| TON route with API key | `200` |
| Redis shared limiter | 10 allowed, then `429`; hashed key in Redis |
| Cloudflare script | Dry-run JSON plan printed |
| Docker/UBI image build | Not run; Docker/Podman unavailable |
| Live OpenShift/Quay/Keycloak/Vault/OSSM/Kyverno | Not run; credentials and cluster access pending |
| Live Cloudflare settings/WAF | Not run; API token and zone ID pending |

## 9. Residual risks and open items

1. **No third-party audit.** The highest-impact unresolved risk.
2. **CSP uses `'unsafe-inline'` for scripts.** Nonce CSP is incompatible with
   the current prerendered Next.js pages without architectural changes.
3. **Core API remains unauthenticated.** Only external-service routes are gated.
   Do not treat demo endpoints as an authorisation boundary.
4. **OIDC path not tested against a live Keycloak.** Unit and header tests cover
   the gate, but issuer/JWKS/scope interoperability needs staging verification.
5. **Valkey, OpenShift, Quay, Vault, OSSM and Kyverno are manifest-verified, not
   runtime-verified.** The optional Valkey single-node file is not HA.
6. **No FIPS claim.** secp256k1 is not FIPS-approved; BSI mapping already flags
   it as a warning. Do not enable FIPS-mode claims without cryptographic review.
7. **Workers rate limiting is per isolate.** Edge rules or a supported shared
   store are required for a global limit.
8. **No WAF, Access or Logpush applied.** The script and checklist are ready but
   require account credentials.
9. **Release and deployment workflows have not been executed in GitHub.** Branch
   push works over SSH and the workflow files are wired, but keyless signing,
   provenance, image promotion and live deployment need a tagged/authorized run.
10. **No independent eIDAS QTSP contract or TON ownership proof.** Those remain
    external/config-gated capabilities, not claims of this bundle.

## 10. Deployment sequence

1. Merge the reviewed branch into `main`, apply the repository settings in
   `.github/GITHUB_SETUP.md` (branch protection, environments, Pages source and
   security features), and create a signed version tag so the hardened release
   workflow can run.
2. Build/push the UBI image to Quay, record the digest, and sign it.
3. Create the OpenShift namespace and `rivicq-app-secrets` (Vault/ESO or CLI);
   deploy optional Valkey and Keycloak; apply the production overlay.
4. Set the Cloudflare zone ID/token and run the edge hardening script; apply
   WAF/rate-limit/Access rules; configure Logpush.
5. Run the verification commands in `deploy/openshift/README.md` and
   `deploy/cloudflare/README.md`, including a real Keycloak token test.
6. Update `GO_LIVE_CHECKLIST.md` only after each item has evidence.

Do not paste API tokens or cluster passwords into chat. Use local `oc login`
and `wrangler login`, or set repository/environment secrets.
