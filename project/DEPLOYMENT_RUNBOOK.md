# RivicQ Enterprise — Deployment Runbook

**Status:** operational runbook as of 2026-12-22. Self-hosted Node path is **verified locally**. Cloudflare Workers + D1 path is **implemented but not deployed/verified live** (no Cloudflare credentials in the build environment; **BLOCKED**). Production requires the approval gates in §9. Full reference: `docs/ENTERPRISE_DEPLOYMENT.md`.

---

## 1. Preconditions

- [ ] Release revision approved (commit/tag); branch `feat/v0.2-controlled-pilot` merged/pushed and CI green.
- [ ] Target environment chosen: **A. Self-hosted Node + SQLite (verified)** or **B. Cloudflare Workers + D1 (staging pending)**.
- [ ] Secret methodology agreed (cloud secret manager, not `.env` in repo/images): `RIVICQ_ENTERPRISE_SESSION_SECRET` (≥24 chars; generate 32 random bytes hex) and `RIVICQ_ENTERPRISE_MASTER_KEY` (generate 32 random bytes hex) exist as separate secrets.
- [ ] TLS termination and DNS plan approved (custom domain `protocol.rivicq.com` only after sign-off; keep `workers_dev`/internal hostname until then).
- [ ] Pilot/self-hosted: `RIVICQ_ENTERPRISE_SIGNUP=disabled` agreed and first owner provisioning path decided (temporary signup at deploy then disable, or controlled provisioning).
- [ ] Synthetic data only until production approval is recorded.
- [ ] Backup location and master-key escrow (stored **separately** from DB backup) prepared.

### Environment variables (enterprise)

| Variable | Required | Recommended production value | Notes |
| --- | --- | --- | --- |
| `RIVICQ_ENTERPRISE_SESSION_SECRET` | Yes (prod) | 64-hex random | Rotating invalidates all sessions |
| `RIVICQ_ENTERPRISE_MASTER_KEY` | Yes for issuer signing | 64-hex random | Needed to unseal issuer keys; losing it makes existing issuers unusable |
| `RIVICQ_ENTERPRISE_STORE` | On Workers | `d1` (Workers); omit/`sqlite` on Node | |
| `RIVICQ_ENTERPRISE_DB_PATH` | Yes in prod for SQLite | `/var/lib/rivicq/enterprise.db` | Persistent volume; production fails closed without it unless `d1` |
| `RIVICQ_ENTERPRISE_SIGNUP` | Recommended | `disabled` | Invite users from Team page |
| `RIVICQ_RATE_LIMIT_PER_MINUTE` | Recommended | `600` (tune) | Default 60 is low for consoles; max 6000 |
| `RIVICQ_REDIS_URL` | Recommended multi-replica | `rediss://…` | Shared rate limiter |
| `RIVICQ_ENTERPRISE_QUOTA_VERIFICATION` / `_ISSUANCE` / `_CHALLENGE` | No | per contract | Daily defaults 1000 / 500 / 5000 |
| `RIVICQ_ENTERPRISE_STATUS_LIST_BITS` | No | `16384` (1024–131072) | Per issuer at registration |
| `RIVICQ_ENTERPRISE_CHALLENGE_TTL_SECONDS` | No | `300` (30–900) | |
| `RIVICQ_ENTERPRISE_CREDENTIAL_TTL_DAYS` | No | `365` | |
| `RIVICQ_ENTERPRISE_SESSION_HOURS` | No | `12` (1–72) | |

Cloudflare Worker vars binding for D1 (once approved): `RIVICQ_ENTERPRISE_STORE=d1`; binding **must** be named `ENTERPRISE_DB`.

---

## 2. Option A — self-hosted Node (verified path)

```bash
npm ci
npm run build                     # builds @rivicq/web with docs sync
# Provide env via your process manager / systemd / container environment, then:
NODE_ENV=production \
RIVICQ_ENTERPRISE_SESSION_SECRET="$SESSION_SECRET" \
RIVICQ_ENTERPRISE_MASTER_KEY="$MASTER_KEY" \
RIVICQ_ENTERPRISE_DB_PATH=/var/lib/rivicq/enterprise.db \
RIVICQ_ENTERPRISE_SIGNUP=disabled \
RIVICQ_RATE_LIMIT_PER_MINUTE=600 \
npm run start -w @rivicq/web -- -p 3000
```

Requirements: Node ≥ 20.9 (verified on v26), persistent directory for the DB (`.data` default if path unset outside production), TLS reverse proxy forwarding `X-Forwarded-Proto: https` so cookies get `Secure`, one instance (SQLite single writer). Health check: `GET /api/v1/health` → 200; `GET /api/enterprise/v1/auth/session` → 401 `AUTH_REQUIRED` (store healthy).

Docker image (`Dockerfile`) builds the same web app; mount a volume at the DB directory and pass env through secrets.

---

## 3. Option B — Cloudflare Workers + D1 (staging pending)

> **Blocked in the current environment:** no Cloudflare API token/account access. Do not attach `protocol.rivicq.com`. See `docs/ENTERPRISE_DEPLOYMENT.md` for config snippets.

1. Create D1 database per environment:
   `cd apps/web && npx wrangler d1 create rivicq-enterprise-staging` (and production only after approval).
2. Add `d1_databases` (`binding: "ENTERPRISE_DB"`, `database_name`, `database_id`) and `vars` (`RIVICQ_ENTERPRISE_STORE: "d1"`, `RIVICQ_ENTERPRISE_SIGNUP: "disabled"`, `RIVICQ_RATE_LIMIT_PER_MINUTE: "600"`) to the chosen env in `apps/web/wrangler.jsonc`.
3. Set secrets (not in file):
   `npx wrangler secret put RIVICQ_ENTERPRISE_SESSION_SECRET --env staging`
   `npx wrangler secret put RIVICQ_ENTERPRISE_MASTER_KEY --env staging`
4. Build and deploy (approved token required):
   `npm run cf:build -w @rivicq/web && npx wrangler deploy --env staging --config apps/web/wrangler.jsonc`
   or run workflow **Deploy Cloudflare Worker** with environment `staging` and repository secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
5. Validate: `/api/v1/health` 200; `/api/enterprise/v1/auth/session` 401 (schema init succeeded); `/enterprise` loads; run API + UI smoke against staging URL; verify Worker logs for D1 errors; confirm `no-store`/`noindex` response headers.
6. Production domain: only after §9 approvals, add route/domain and run the same checks.

---

## 4. Post-deploy verification checklist

- [ ] `curl -fsS https://<host>/api/v1/health` returns 200 (platform health).
- [ ] `curl -s -o /dev/null -w '%{http_code}' https://<host>/api/enterprise/v1/auth/session` returns 401 (enterprise store reachable; 503 means misconfigured secret/DB).
- [ ] `curl -sI https://<host>/enterprise` includes `Cache-Control: no-store` on API; page is `noindex` (console is unauthenticated shell).
- [ ] Create/invite owner in staging; sign in; cookies carry `HttpOnly`, `Secure`, `SameSite=Lax`; CSRF cookie set.
- [ ] Register issuer; compressed public key shown once; key not retrievable later.
- [ ] Create/publish policy; add verifier; issue synthetic credential; verify accepted.
- [ ] Replay same verify request → `409 CHALLENGE_CONSUMED`; missing CSRF on session mutation → `403 CSRF_FAILED`.
- [ ] API key with limited scope: allowed read works; forbidden management call → 403; revoke → 401.
- [ ] Revoke credential → verify returns `credential_revoked` (takes effect in new challenge).
- [ ] Audit log shows issue/verify/replay/revoke/key events; no attribute values or DOB in audit or raw DB (SQLite only).
- [ ] Automated checks: `scripts/enterprise-smoke.mjs` and (where browser available) `scripts/enterprise-ui-smoke.mjs` pass against staging host with disposable org; never with real data.
- [ ] Rate limit behaves (429 after burst threshold) and quota counters in `/usage` increment.

Smoke harness commands: see `project/FINAL_REPORT.md` §8.

---

## 5. Monitoring & alerting

- Watch structured JSON logs from the app: `enterprise_api_request` (requestId, method, path, status, durationMs, authType, actorRole), `enterprise_api_unhandled_error` (errorName, requestId).
- Alert on: 5xx rate, `503 ENTERPRISE_STORE_UNAVAILABLE`, spikes in `401`/`403 CSRF_FAILED`/`409 CHALLENGE_CONSUMED`/`429`, D1 errors (Workers analytics/logpush), process restarts, disk usage/DB WAL growth, certificate expiry.
- No built-in metrics/tracing export or enterprise readiness probe exists yet; rely on platform logs/WAF analytics and the session-endpoint probe.
- Weekly: review audit export, API key inventory, owner/admin accounts, unused API keys.

---

## 6. Backup & restore

**SQLite (self-hosted)**

- Back up: scheduled `sqlite3 /var/lib/rivicq/enterprise.db ".backup '/backup/enterprise-$(date +%F).db'"` or volume snapshot (WAL checkpoint). Verify backup integrity (`PRAGMA integrity_check`, open a copy).
- Store `RIVICQ_ENTERPRISE_MASTER_KEY` **separately** (e.g. secret manager escrow). DB + master key together can unseal issuer keys.
- Restore: stop app → replace DB file with backup (same owner/permissions) → run integrity check → start → verify health/session probe → spot-check login/audit. Sessions remain valid if session secret unchanged.
- Test restore quarterly and before pilot go-live.

**D1 (Cloudflare, after deployment)**

- Enable/verify D1 Time Travel retention and schedule `wrangler d1 export <db> --remote --output=...` to approved storage; test import path in staging.

**Vaults:** never stored server-side; cannot be backed up or recovered. Lost vault = reissue credential.

---

## 7. Routine operations

| Task | Procedure |
| --- | --- |
| Rotate session secret | Generate new ≥24-char secret in secret manager → restart/redeploy → all users sign in again. |
| Rotate master key | **No automated re-wrap tool exists.** Requires stopping issuer signing, backing up DB, and running a controlled migration (currently a manual engineering task; plan maintenance window). Do not rotate casually. |
| Revoke compromised API key | Console → API Keys → revoke, or `DELETE /api/enterprise/v1/api-keys/:id` as owner/admin. Check audit events. |
| Disable issuer | Console Issuers → disable (old credentials remain verifiable by design only if policy allows that issuer and status; new issuance blocked). |
| Revoke credential | Console Credentials or `DELETE /api/enterprise/v1/credentials/:id`; does not require holder vault. |
| Disable user | Team → disable. Existing sessions rejected at next request; cannot log in. Cannot disable last active owner. |
| Disable org | Service/store operation (`updateOrganization status`) — no UI button; sessions fail closed. |
| Upgrade release | Follow §8 rollback-ready deploy; run post-deploy checklist; watch logs for 30 minutes. |

---

## 8. Deployment and rollback

**Deploy** (either option): use CI-built artifact/tag; take pre-deploy backup; apply only additive env/config changes; run checklist §4.

**Rollback**

- Workers: `npx wrangler deployments list --config apps/web/wrangler.jsonc` then `npx wrangler rollback <deployment-id>` (or redeploy previous tag via workflow). Schema migrations are additive `CREATE TABLE IF NOT EXISTS`; rolling back code does not require reverting the DB.
- Self-hosted: stop service → redeploy previous image/build → restore DB backup only if schema/data compatibility requires it → restore env → start → run health/session checks.
- Config rollback: revert `wrangler.jsonc`/env via reviewed change; keep secrets unchanged unless compromised.

---

## 9. Approval gates before production

1. Signed-off independent security review/penetration test (including this repo's documented issues addressed or accepted).
2. External KMS/HSM or documented, approved risk acceptance for software-sealed issuer keys; master-key ceremony/escrow documented.
3. Hosted persistence verified live (D1 or managed SQL), backups/restore drilled, multi-replica challenge safety tested.
4. Rate limiting/WAF shared or edge-enforced; monitoring/alerting live; incident contacts published.
5. Legal: DPA, terms, Impressum (address/register details), privacy notice, retention/deletion process.
6. Staging evidence pack attached: smoke + UI checks, benchmark, logs, access review.
7. Commercial: contract signed; plan quotas configured; support staffing confirmed.

---

## 10. Incident quick actions

| Symptom | First actions |
| --- | --- |
| Enterprise routes return 503 | Check `RIVICQ_ENTERPRISE_SESSION_SECRET` (≥24 chars in prod), `RIVICQ_ENTERPRISE_DB_PATH`/disk, D1 binding name `ENTERPRISE_DB`, Worker logs; confirm `/api/v1/health` works separately. |
| Master key or DB suspected compromised | Rotate session secret now (logs everyone out); disable affected issuers (`Issuers → disable`) and revoke candidate credentials; rotate master key via manual migration; preserve audit/DB copies for investigation; notify per DPA/legal. |
| API key leak | Revoke key; review audit events (`apikey.*`, requests with that key); rotate if shared; check usage quota anomalies. |
| Spikes 401/403/429 | Check WAF/rate-limit logs; lower per-IP threshold, enable challenge; verify Redis/limit config; notify support if legitimate traffic throttled. |
| Replay alert / suspicious verification | Confirm `409 CHALLENGE_CONSUMED` event; investigate actor/API key and issuer/policy; revoke key/credential if needed. |
| Deploy regression | Execute §8 rollback; verify health/session; record incident. |

---

## 11. Current environment blockers (2026-12-22)

- **No Cloudflare credentials/account access:** staging/production deployment and live D1 verification are `BLOCKED`; `wrangler.jsonc` intentionally has only commented D1 instructions and no custom-domain route.
- **No GitHub API token/`gh`:** PR creation `BLOCKED`; push via SSH (`git@github.com:RivicQ/rivicq-protocol.git`) and use compare URL.
- **No independent audit / KMS / SSO / MFA / email:** roadmap or approval-gate items; do not promise in pilot contracts today.
