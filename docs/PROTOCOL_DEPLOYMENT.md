# Protocol Deployment

**Applies to:** v0.2.0-pilot.1
**Status:** Deployment procedure documented; development, staging and production Workers were deployed and smoke-tested on a temporary Cloudflare preview account. Operator-account staging and production have not yet been provisioned from this release.

## 1. Deployment model

One Node.js service runs the Next.js web app and `/api/v1` route handlers. The protocol engine executes in-process. No database, queue, object store, cache or external cryptographic service is required.

Do **not** deploy this product together with RivicQ CSPM or EaaS. Separate services, credentials, domains and data stores.

Do **not** use the legacy `helm/`, `terraform/`, `Dockerfile.enterprise`, `crosschain-hub/` or `INFRASTRUCTURE_README.md` for this product. They describe the old prototype.

## 2. Requirements

| Requirement | Value |
| --- | --- |
| Node.js | ≥ 20.9 (tested with 26.7) |
| npm | 10+ (tested with 11.19) |
| Runtime | Node.js (API routes require the Node runtime) |
| Memory | 512 MB+ recommended for build; 256 MB+ at runtime |
| CPU | 1 vCPU sufficient for evaluation load |
| TLS | Required; terminate at the platform/proxy |
| Persistent storage | None required by the app |

## 3. Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | Production: yes | undefined | `production` enables production behaviour |
| `PORT` | Hosting-dependent | 3000 | HTTP port for `next start` |
| `RIVICQ_TRUSTED_ISSUER_KEYS` | Production: yes | demo issuer | Comma-separated compressed secp256k1 issuer public keys |
| `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL` | Production: yes | auto | Require API key/OIDC on eIDAS and TON routes |
| `RIVICQ_API_KEYS` | Optional | unset | Comma-separated API keys (≥16 chars) for external routes |
| `RIVICQ_OIDC_ISSUER` / `RIVICQ_OIDC_AUDIENCE` | Optional | unset | OIDC issuer and audience for bearer validation |
| `RIVICQ_OIDC_JWKS_URL` | Optional | discovery | Override JWKS URL when discovery is unavailable |
| `RIVICQ_OIDC_REQUIRED_SCOPE` | Optional | unset | Required OIDC scope on external routes |
| `RIVICQ_REDIS_URL` | Optional | unset | Redis/Valkey URL for a shared rate limiter |
| `RIVICQ_RATE_LIMIT_PER_MINUTE` | Optional | 60 | Shared/per-process bucket capacity (10–6000) |

### 3.1 Trusted issuer keys

```bash
RIVICQ_TRUSTED_ISSUER_KEYS=0x02abc...,0x02def...
```

- If unset or empty, only `DEMO_ISSUER.publicKey` is trusted.
- Whitespace around entries is trimmed; empty entries are ignored.
- There is no discovery, revocation or rotation mechanism yet.
- Changing this value changes credential acceptance immediately on restart/redeploy.
- `/api/v1/protocol` reports whether the source is `environment` or `demo-default`.

Production must not rely on the demo issuer. There is no production issuer implementation in this release; integrating one is a roadmap item.

## 4. Local production run

```bash
npm ci
npm run typecheck
npm run test:all
npm run build
npm run start
```

`npm run build` triggers `prebuild` → `apps/web/scripts/sync-docs.mjs`, which copies root `docs/*.md` into `apps/web/public/docs`. Missing docs produce fallback pages; run the docs sync before building.

The server listens on `http://localhost:3000` by default.

## 5. Container deployment

A multi-stage `Dockerfile` is provided at the repository root and builds the web app with workspaces intact. A legacy Rust Dockerfile is preserved as `Dockerfile.legacy` and must not be used.

Build:

```bash
docker build -t rivicq-protocol:0.2.0-pilot.1 .
```

Run:

```bash
docker run --rm -p 3000:3000 \
  -e NODE_ENV=production \
  -e RIVICQ_TRUSTED_ISSUER_KEYS="0x02..." \
  rivicq-protocol:0.2.0-pilot.1
```

Container guidance:

- Run as a non-root user (the provided image sets one).
- Do not bake secrets into the image; inject at runtime.
- Scan the image (Trivy/Grype) and sign it before production.
- The image is not yet scanned or signed in this release.
- Do not mount the repository or legacy directories into production.

## 6. Vercel / managed Next.js hosting

- Import the repository as a monorepo.
- Set the root directory to `apps/web` **or** configure the build command at the repository root. If using the root, ensure the workspace install and `npm run build` run from the root.
- Use the Node.js runtime; do not force API routes to Edge.
- Set `RIVICQ_TRUSTED_ISSUER_KEYS` in project environment settings.
- Confirm the platform forwards `x-forwarded-for` and strips client-supplied forwarding headers.
- Verify that the build copies docs (the `prebuild` script does this) and that `/docs/API_REFERENCE` renders.

Managed platforms impose their own request body limits, timeouts and IP handling. Validate that 96 KiB bodies and 60 requests/minute behaviour match expectations.

## 7. Reverse proxy and rate limiting

The limiter is keyed from forwarding headers:

1. first value in `x-forwarded-for`,
2. else `x-real-ip`,
3. else `cf-connecting-ip`,
4. else `local`.

With `RIVICQ_REDIS_URL`, a Redis/Valkey Lua token bucket coordinates limits across replicas; client keys are SHA-256 hashed before storage. Without it, buckets are per process and global capacity multiplies by replica count. Redis failures fall back to memory after a short backoff.

Requirements:

- Only trust forwarding headers from a proxy you control.
- The proxy must overwrite, not append untrusted client values.
- Use `RIVICQ_REDIS_URL` or an edge limiter for multi-instance deployments.
- Apply a WAF and DDoS protection at the edge; the Cloudflare checklist is in `deploy/cloudflare/README.md`.

Example nginx front matter (illustrative, not a complete config):

```nginx
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Real-IP $remote_addr;
client_max_body_size 128k;
```

## 8. Scaling

| Concern | Behaviour |
| --- | --- |
| Statelessness | API holds no sessions; any instance can serve any request |
| Rate limit | Shared with `RIVICQ_REDIS_URL`; otherwise per instance (global limit = limit × replicas) |
| Demo issuance | Public and stateless; spam multiplies with replicas |
| Docs | Served statically from the build |
| Cold start | Node + Next.js startup; crypto modules load fast |
| CPU | Proof verification is CPU-bound; monitor p95 latency |

Horizontal scaling is architecturally possible but must be paired with a shared limiter (`RIVICQ_REDIS_URL`) and gateway controls.

## 9. Security configuration checklist

- [ ] TLS 1.2+ with modern ciphers (platform-managed or proxy).
- [ ] HSTS enabled at the platform/proxy (not set by the app).
- [ ] CSP configured at the platform/proxy (not set by the app).
- [ ] `x-forwarded-for` sanitised.
- [ ] Demo issuance disabled or restricted for non-demo deployments.
- [ ] `RIVICQ_TRUSTED_ISSUER_KEYS` set to production issuers only.
- [ ] Rate limiting validated at expected concurrency.
- [ ] No request-body logging enabled at the platform.
- [ ] Access logs reviewed for sensitive query parameters (the app never puts witness in URLs).
- [ ] Dependency and container scanning enabled.
- [ ] Backups/retention policy defined for platform logs.
- [ ] Monitoring on error rate, 429 rate and p95 latency.

## 10. Observability

The app emits structured JSON logs to stdout for API requests and unhandled errors:

- `api_request`: requestId, method, path, status, durationMs, demo flag.
- `api_unhandled_error`: requestId, path, error name.

It does not log request bodies, headers, keys, values or proofs. Correlate with the `x-request-id` response header.

There is no built-in metrics endpoint, tracing or alerting. Add platform-level monitoring.

## 11. Health and readiness

`GET /api/v1/health` returns process status, version, uptime and environment. Use it for liveness/readiness. It does not perform a cryptographic self-test.

## 12. Data handling during deployment

- No database migrations.
- No persistence layer.
- No server-side session store.
- No analytics or third-party scripts shipped.
- Demo issuance returns sensitive vault data in the response; ensure TLS and prohibit response-body logging at the edge.

## 13. Rollback

- Redeploy the previous container/image or platform deployment.
- No schema or data migration to roll back.
- Changing `RIVICQ_TRUSTED_ISSUER_KEYS` back restores the previous issuer trust set.
- Because the API is stateless, rollback risk is limited to behavioural/version differences.

## 14. Legacy warning

The following existing files are for the legacy prototype and must not be used:

- `Dockerfile.legacy` (preserved legacy Rust image; the new platform uses the root `Dockerfile`)
- `Dockerfile.enterprise`
- `docker-compose.yml` (legacy compose)
- `helm/`
- `terraform/`
- `build.sh`
- `INFRASTRUCTURE_README.md`
- `crosschain-hub/` deployment assets
- `.github/workflows/cd.yml` legacy ECS deployment (replaced)

If any of these are applied to this product, deployment is unsupported and unsafe.

## 15. Deployment status

| Item | Status |
| --- | --- |
| Local production build | Verified in release checklist |
| Container image | Defined; build verification in release checklist |
| CI pipeline | Defined for this release; legacy Rust workflow preserved separately |
| Staging deployment | Not executed |
| Production deployment | Not executed |
| Domain/TLS | Not provisioned |
| Monitoring/alerting | Not provisioned |

See `GO_LIVE_CHECKLIST.md`.

## 16. Cloudflare Workers via OpenNext

The web application can be adapted for Cloudflare Workers with `@opennextjs/cloudflare`.

**Files**

- `apps/web/open-next.config.ts`
- `apps/web/wrangler.jsonc`
- `.github/workflows/deploy-cloudflare.yml`

**Commands**

```bash
npm run cf:build --workspace @rivicq/web
npm run cf:preview --workspace @rivicq/web
npm run cf:deploy:development --workspace @rivicq/web
npm run cf:deploy:staging --workspace @rivicq/web
npm run cf:deploy:production --workspace @rivicq/web
```

Development, staging and production deploy to separate Workers so a promotion never overwrites another environment:

| Environment | Worker name | Deploy |
| --- | --- | --- |
| Development | `rivicq-protocol-development` | `opennextjs-cloudflare deploy --env development` |
| Staging | `rivicq-protocol-staging` | `opennextjs-cloudflare deploy --env staging` |
| Production | `rivicq-protocol-production` | `opennextjs-cloudflare deploy --env production` |

Each environment sets `workers_dev: true` explicitly so Workers build and staging environments get their own `*.workers.dev` hostname. The `deploy-cloudflare.yml` workflow selects the environment from its dispatch input and deploys with the matching `--env` flag; tag pushes deploy production. Use GitHub environments `development`, `staging` and `production` for separate secrets and approval rules. Attach the production custom domain only to `rivicq-protocol-production`.

**Requirements**

- Cloudflare account with Workers enabled.
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` for deployment.
- Attach `protocol.rivicq.com` as a custom domain after the zone is active. Do not replace the separate `rivicq.com` marketing site.
- Put `RIVICQ_TRUSTED_ISSUER_KEYS`, `RIVICQ_EIDAS_*`, `RIVICQ_TON_*` and `RIVICQ_NOTCOIN_JETTON_MASTER` in Worker secrets/vars as appropriate.

**Operational caveats**

- The in-memory rate limiter is per isolate. Use Cloudflare rate limiting or a shared store for production.
- eIDAS and TON routes require outbound fetch and provider allowlisting.
- The OpenNext build has been verified locally and deployed to a temporary Cloudflare preview account for development, staging and production, with 24/24 smoke checks passing on each Worker. Temporary preview deployments expire unless claimed; operator-account provisioning still requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- Review `STANDARDS_INTEGRATION.md` before enabling eIDAS or Notcoin paths.


## 17. OpenShift / Red Hat bundle

`deploy/openshift` provides UBI 9, Kustomize base/overlays, restricted SCC posture, read-only root filesystem, NetworkPolicy, HPA/PDB, TLS Route, optional Valkey, Vault/External Secrets, Keycloak, OSSM STRICT mTLS, ServiceMonitor and Kyverno.

```bash
kubectl kustomize deploy/openshift/overlays/production
oc apply -k deploy/openshift/overlays/production
```

See `deploy/openshift/README.md` and `docs/SECURITY_HARDENING_ANALYSIS.md`. The manifests have been rendered locally but not applied to a live cluster.

## 18. Related documents

- `REPOSITORY_STRUCTURE.md`
- `INTEGRATIONS.md`
- `SECURITY_HARDENING_ANALYSIS.md`
- `STANDARDS_INTEGRATION.md`
- `PROTOCOL_ARCHITECTURE.md`
- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `GO_LIVE_CHECKLIST.md`
- `KNOWN_LIMITATIONS.md`
- `.github/SECRETS.md` and `.github/GITHUB_SETUP.md` (repository workflow secrets and GitHub environment settings)
