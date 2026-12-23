# Enterprise deployment & operations

This guide covers running the RivicQ Enterprise control plane and API in a self-hosted Node environment (verified) and on Cloudflare Workers with D1 (implemented, **not yet verified against live Cloudflare** in this environment).

For the feature and API reference see [Enterprise platform](ENTERPRISE_PLATFORM.md); for controls and threats see [Enterprise security](ENTERPRISE_SECURITY.md).

> **Pilot posture.** Deploy to staging only while the pilot is under active evaluation. Production traffic and the `protocol.rivicq.com` route require explicit sign-off (see [Approval gates](#approval-gates)) and must not be enabled from this repository as-is.

## Configuration

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `RIVICQ_ENTERPRISE_SESSION_SECRET` | Yes in production | dev-only fallback outside production | At least 24 characters. Signs session tokens. Rotating it invalidates all sessions. |
| `RIVICQ_ENTERPRISE_MASTER_KEY` | Yes in production (for issuers) | none | At least 16 characters; use a high-entropy secret (e.g. 32 random bytes hex). Seals issuer private keys with AES-256-GCM. Without it, issuer registration returns `503 KMS_NOT_CONFIGURED`. Changing it makes previously sealed issuer keys unreadable. |
| `RIVICQ_ENTERPRISE_STORE` | Cloudflare: Yes | `sqlite` | `sqlite` for Node/self-hosted, `d1` for Workers with the `ENTERPRISE_DB` D1 binding. |
| `RIVICQ_ENTERPRISE_DB_PATH` | Yes in production for SQLite | `./.data/enterprise.db` | Filesystem path for the SQLite database. In production without this (or without `d1`), enterprise routes return `503 ENTERPRISE_STORE_UNAVAILABLE`. |
| `RIVICQ_ENTERPRISE_SIGNUP` | Recommended | `enabled` outside production, `disabled` in production | `enabled` or `disabled`. Disable self-service signup for hosted pilots and onboard via invitations. |
| `RIVICQ_ENTERPRISE_STATUS_LIST_BITS` | No | `16384` | Status-list size per issuer (1,024–131,072). Larger lists leak less position information but grow the signed token. Applies at issuer registration. |
| `RIVICQ_ENTERPRISE_SESSION_HOURS` | No | `12` | Session TTL (1–72 hours). |
| `RIVICQ_ENTERPRISE_CHALLENGE_TTL_SECONDS` | No | `300` | Challenge lifetime (30–900 seconds). |
| `RIVICQ_ENTERPRISE_CREDENTIAL_TTL_DAYS` | No | `365` | Default credential lifetime when issuance omits `expiresInDays`. |
| `RIVICQ_ENTERPRISE_QUOTA_VERIFICATION` | No | `1000` | Default daily verification quota per organisation when no explicit quota row exists. |
| `RIVICQ_ENTERPRISE_QUOTA_ISSUANCE` | No | `500` | Default daily issuance quota. |
| `RIVICQ_ENTERPRISE_QUOTA_CHALLENGE` | No | `5000` | Default daily challenge quota. |
| `RIVICQ_RATE_LIMIT_PER_MINUTE` | Recommended | `60` | Shared platform token bucket used by `/api/enterprise/v1/*`. Raise to e.g. `600`–`6000` for consoles and machine clients; the default 60/min per IP is quickly exhausted by UI page loads and automated tests. |
| `RIVICQ_REDIS_URL` | Recommended for multi-replica | none | When set, rate limiting uses a shared Redis/Valkey bucket across replicas. Without it, limits are per instance. |

Secrets must be delivered by the platform secret store (Cloudflare secrets, Docker/Kubernetes secrets, etc.) — never commit them or place them in `NEXT_PUBLIC_*` variables.

## Option A — self-hosted Node (verified)

Requirements: Node.js ≥ 20.9 (repo tested on Node 26), a persistent volume, TLS-terminating reverse proxy.

```bash
npm ci
npm run build -w @rivicq/web

export NODE_ENV=production
export RIVICQ_ENTERPRISE_SESSION_SECRET="$(openssl rand -hex 32)"
export RIVICQ_ENTERPRISE_MASTER_KEY="$(openssl rand -hex 32)"
export RIVICQ_ENTERPRISE_DB_PATH=/var/lib/rivicq/enterprise.db
export RIVICQ_ENTERPRISE_SIGNUP=disabled        # invite users from the console instead
export RIVICQ_RATE_LIMIT_PER_MINUTE=600
# export RIVICQ_REDIS_URL=rediss://...           # for multiple replicas

npm run start -w @rivicq/web -- -p 3000
```

Operational notes:

- **Persistence:** only the SQLite file plus the master key are stateful. Mount `.data/` (or the configured path) on a persistent volume; back up via SQLite online backup or `VACUUM INTO` while the process is idle. Sessions, users, issuers, policies, credentials metadata, audit events, API-key hashes, usage counters and quotas all live there. **Holder attribute vaults are not stored anywhere** — losing the vault is unrecoverable by design.
- **Single writer:** SQLite WAL mode is enabled by the driver (`busy_timeout=5000`). Run one application instance (or replicas sharing a single writer with low concurrency) for the pilot. For horizontal scaling, use D1 (below) or add a Postgres driver.
- **The Docker image build (`Dockerfile`) builds the platform web app.** Run it with the environment above and a mounted volume; terminate TLS at the proxy and forward `X-Forwarded-Proto: https` so session cookies are marked `Secure`.
- **Health checks:** use `GET /api/v1/health` for process liveness. There is no dedicated enterprise readiness probe; `GET /api/enterprise/v1/auth/session` returns `401 AUTH_REQUIRED` when the service is healthy and `503` when the store/configuration is unavailable.
- **Signup:** for hosted pilots set `RIVICQ_ENTERPRISE_SIGNUP=disabled`; the first owner account can be created by temporarily enabling signup, or by provisioning through the service API. Invitations from the Team page are manual links (no email delivery).

### Smoke verification after deployment

```bash
RIVICQ_ENTERPRISE_DB_PATH=/var/lib/rivicq/enterprise.db \
ENTERPRISE_BASE_URL=https://your-host.example node scripts/enterprise-smoke.mjs
```

The script creates a throwaway organisation, issues a credential and verifies it, exercises replays/CSRF/API keys/revocation/audit, checks the compliance report (authentication, `audit.read` RBAC, framework filtering/aliases, unknown-framework `422`, evidence accuracy after revocation and no email/attribute/key leakage), and (when `ENTERPRISE_DB_INSPECT` points at the SQLite file) checks the database file does not contain holder attribute values, vault data or private keys. Run it only against staging or with a disposable organisation.

## Option B — Cloudflare Workers + D1 (implemented, staging pending)

The repository already builds with OpenNext (`npm run cf:build -w @rivicq/web`) and declares the Worker in `apps/web/wrangler.jsonc` (`rivicq-protocol-production`, compatibility date `2026-12-01`, `nodejs_compat`). The deploy workflow is `.github/workflows/deploy-cloudflare.yml`. What is still required for the enterprise console on Workers:

1. **Create a D1 database per environment** (staging first):

   ```bash
   cd apps/web
   npx wrangler d1 create rivicq-enterprise-staging
   npx wrangler d1 create rivicq-enterprise-production
   ```

2. **Add the D1 binding** to the environment(s) in `apps/web/wrangler.jsonc`. The binding name **must** be `ENTERPRISE_DB`; the application looks it up through `getCloudflareContext()` from `@opennextjs/cloudflare`:

   ```jsonc
   "env": {
     "staging": {
       "name": "rivicq-protocol-staging",
       "workers_dev": true,
       "d1_databases": [
         { "binding": "ENTERPRISE_DB", "database_name": "rivicq-enterprise-staging", "database_id": "<uuid-from-create>" }
       ],
       "vars": {
         "RIVICQ_ENTERPRISE_STORE": "d1",
         "RIVICQ_ENTERPRISE_SIGNUP": "disabled",
         "RIVICQ_RATE_LIMIT_PER_MINUTE": "600"
       }
     }
   }
   ```

   Repeat for `production` with the production database and `database_id`. Keep `workers_dev: true` until the custom domain is approved.

3. **Provision secrets** (never in `wrangler.jsonc`):

   ```bash
   npx wrangler secret put RIVICQ_ENTERPRISE_SESSION_SECRET --env staging
   npx wrangler secret put RIVICQ_ENTERPRISE_MASTER_KEY --env staging
   ```

   The schema is created automatically on first use (`ensureSchema` is idempotent: all statements use `CREATE TABLE IF NOT EXISTS`/`CREATE INDEX IF NOT EXISTS`).

4. **Build and deploy staging** with an approved Cloudflare API token (`Workers Scripts: Edit`, `D1: Edit` on the account):

   ```bash
   npm run cf:build -w @rivicq/web
   npx wrangler deploy --env staging --config apps/web/wrangler.jsonc
   ```

   Or run the **Deploy Cloudflare Worker** workflow with environment `staging`. The workflow requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository/environment secrets.

5. **Verify staging** before any production promotion:

   - `GET https://<staging-worker>/api/v1/health` → 200.
   - `GET https://<staging-worker>/api/enterprise/v1/auth/session` → `401 AUTH_REQUIRED` (means the D1 binding and schema initialised).
   - Run the browser walkthrough at `/enterprise` and `scripts/enterprise-smoke.mjs` with `ENTERPRISE_BASE_URL` pointing at staging (note: `ENTERPRISE_DB_INSPECT` is SQLite-only and is skipped for D1).
   - Confirm no `503 ENTERPRISE_STORE_UNAVAILABLE` and check Worker logs for D1 errors.
   - Confirm `https://staging.../enterprise` sends `cache-control: no-store` and `x-robots-tag: noindex` on API responses.

6. **Promote to production only after approval.** The custom domain route (`protocol.rivicq.com`) remains commented in `wrangler.jsonc`; attach it only after DNS/zone readiness and sign-off. The GitHub Pages site (`rivicq.github.io/rivicq-protocol`) is static documentation only — it does not host the API or console.

### D1 implementation notes and caveats

- **Driver:** `createD1Driver` in `enterprise/src/db.ts` adapts the D1 prepared-statement API (`prepare/bind/all/first/run/batch`) to the store's `SqlDriver` (booleans normalised to 0/1, `undefined` to `null`). [D1 adapter tests](ENTERPRISE_PLATFORM.md#local-development-and-verification) exercise the full issue/verify/revoke flow and `ensureSchema` through a D1-shaped fake backed by SQLite; **live D1 has not been tested** in this environment (no Cloudflare credentials or account access).
- **SQLite is unavailable on Workers.** The app selects the D1 driver when `RIVICQ_ENTERPRISE_STORE=d1` and fails closed otherwise. Note that `node:sqlite` is not usable in `workerd`.
- **D1 query semantics:** D1 batch statements are not wrapped in an explicit transaction; `ensureSchema` is idempotent, and challenge consumption relies on a single conditional `UPDATE ... WHERE consumed_at IS NULL` whose affected-row count is authoritative, so single-use semantics hold on D1 without an explicit transaction. Status-list bit updates use an optimistic `WHERE version = ?` check and retry.
- **Limits:** D1 has per-query row-size and query-duration limits; the status-list bitstring is stored as a BLOB and fetched in full for status-list checks — fine at the default 16,384 bits (2 KiB) but revisit for much larger lists or high verification volumes.
- **OpenNext + binding:** the D1 binding is read through `@opennextjs/cloudflare`'s `getCloudflareContext({ async: true })`. Confirm the binding resolves in your OpenNext version by checking `/api/enterprise/v1/auth/session` returns 401 rather than 503 on staging.
- **Node runtime declarations:** enterprise routes export `runtime = 'nodejs'`; `node:crypto` is required by the enterprise package. `nodejs_compat` is already set in `wrangler.jsonc`.

## Rate limiting and abuse controls

- `/api/enterprise/v1/*` is wrapped by the platform token bucket (`takeToken`). It is keyed by client IP (`cf-connecting-ip`/`x-forwarded-for`) and returns `429 RATE_LIMITED` with `Retry-After`.
- In-memory fallback is per process. For multiple replicas or Workers isolates, configure `RIVICQ_REDIS_URL` for a shared limit.
- The enterprise API also enforces daily organisation quotas (`verification`, `issuance`, `challenge`) returning `429 QUOTA_EXCEEDED`.
- Request bodies are capped at 96 KiB; oversized requests return `413 BODY_TOO_LARGE`.
- Consider Cloudflare WAF/rate-limiting rules on `/api/enterprise/v1/auth/*` and Turnstile on signup if you enable self-service signup publicly. These are deployment controls, not implemented in the app.

## Monitoring and logging

- Enterprise routes emit structured JSON logs via the shared logger: `enterprise_api_request` with request ID, method, path, status, duration, auth type (`session`/`api-key`/`none`) and actor role — no emails, tokens or attributes.
- Unhandled failures log `enterprise_api_unhandled_error` with the error name and request ID; 5xx responses carry the same `requestId` for correlation.
- There is no built-in metrics/tracing export or alerting in this build. Use the platform's log pipeline; watch for spikes in `401`/`403 CSRF_FAILED`, `409 CHALLENGE_CONSUMED`, `429`, and `5xx`.

## Backup and recovery

- **SQLite:** snapshot the database file (with WAL checkpoint) using your volume snapshot tooling or `sqlite3 enterprise.db ".backup 'enterprise-backup.db'"`. Restore by replacing the file while the app is stopped. Back up the master key **separately** from the database — a stolen database without the master key does not expose issuer private keys, but without the master key you cannot sign with existing issuers.
- **D1:** use D1 Time Travel (`wrangler d1 time-travel`) or `wrangler d1 export` on a schedule.
- **Vaults:** not backed up anywhere by the system. Issue a new credential if a holder loses a vault.
- **Sessions:** rotating `RIVICQ_ENTERPRISE_SESSION_SECRET` invalidates every session (users sign in again).

## Approval gates

Before enabling production traffic (including `protocol.rivicq.com` and public signup), require documented sign-off for:

1. Independent security review / penetration test of the enterprise package, console and deployed infrastructure (not yet performed).
2. External KMS/HSM integration or an explicit, time-boxed risk acceptance for software-sealed issuer keys.
3. A decision on persistence: verified Cloudflare D1 path or a managed SQL database with tested backups and multi-replica safety.
4. Rate-limit architecture (shared Redis or WAF rules) and abuse monitoring.
5. Data protection review: DPA, retention, data residency, incident response and vulnerability disclosure contacts.
6. Staging verification evidence (smoke + UI walkthrough + logs) attached to the release record.

## Rollback

- **Workers:** deploy the previous Worker version (`wrangler rollback --env <env>` or `wrangler deployments`), or re-run the deploy workflow from the last approved tag. D1 schema changes are additive (`IF NOT EXISTS`); rolling back code does not require rolling back the database.
- **Self-hosted:** keep the previous image/build and the pre-deploy SQLite backup. Stop the service, restore the `enterprise.db` snapshot if schema/data compatibility requires it, restore environment variables, and restart.

## Known deployment blockers in the current environment

- **Cloudflare deployment not executed:** no `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID`, no interactive `wrangler login`, and no account access are available here. `wrangler.jsonc` intentionally has no D1 binding or custom-domain route yet.
- **GitHub PR creation:** the repository remote authenticates over SSH (`git@github.com:RivicQ/rivicq-protocol.git`); HTTPS pushes without credentials fail and the GitHub CLI/API token is not available in this environment.
