# GitHub Actions Secrets & Runtime Configuration

**Applies to:** v0.2.0-pilot.1
**Scope:** secrets consumed by `.github/workflows/*` and where application runtime secrets belong. Repository protection settings are documented in [GITHUB_SETUP.md](GITHUB_SETUP.md).

## 1. Workflow secrets

Only the Cloudflare workflows require manually configured secrets. Everything else uses the automatically provided `GITHUB_TOKEN` with the permissions declared in each workflow.

| Secret | Used by | Required for | Least-privilege scope / notes |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | `deploy-cloudflare.yml` | Build and deploy the selected Worker environment | For deployment: Workers Scripts edit (and account read). Set as an **environment-scoped** secret on `development`, `staging` and `production`. |
| `CLOUDFLARE_ACCOUNT_ID` | `deploy-cloudflare.yml` | Wrangler deploy | Account identifier; set per environment or at repository level. |
| `CLOUDFLARE_API_TOKEN` | `cloudflare-security.yml` (`apply` input only) | Apply zone TLS/HSTS settings | For edge hardening: Zone Settings edit and Zone read only. This workflow has no `environment:` block, so it reads the repository-level secret. Prefer a separate, zone-scoped token rather than reusing the Workers token. |
| `CLOUDFLARE_ZONE_ID` | `cloudflare-security.yml` (`apply` input only) | Apply zone settings | Repository-level secret; not needed for dry-run. |

Automatic token usage:

- `release.yml` logs in to GHCR with `GITHUB_TOKEN` (`packages: write`) and creates the GitHub Release with `contents: write`.
- `pages.yml` publishes to `gh-pages` and requests a Pages build with `GITHUB_TOKEN` (`contents: write`, `pages: write`).
- `security.yml`, `scorecard.yml` and `codeql-action` use `security-events: write` for SARIF uploads.
- No personal access token, `GHCR_TOKEN` or `GITHUB_USER` secret is required.

### Not used by current workflows

The following legacy Crosschain Hub secrets are **not** consumed and should not be configured for this repository: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `DOCKER_USERNAME`, `DOCKER_PASSWORD`, `SLACK_WEBHOOK`, `DISCORD_WEBHOOK`, `ENTERPRISE_SLACK_WEBHOOK`, `CRATES_IO_TOKEN`, `GITLEAKS_LICENSE`, `KUBECONFIG_ENTERPRISE`, `CODECOV_TOKEN`. Gitleaks runs as the open-source CLI without a license key. The legacy workflow in `.github/workflows/legacy-ci.yml` is manual-only and requires no secrets.

## 2. Application runtime configuration (not GitHub Actions secrets)

Runtime settings are consumed by the web app, not by workflows. Deliver them through your host's secret store: environment variables on the Node host, `wrangler secret put <NAME> --env <environment>` for Workers, or the OpenShift/Kubernetes Secret referenced by `deploy/openshift/base/deployment.yaml`. Never commit them or put them in `NEXT_PUBLIC_*` variables.

Annotated reference for every runtime variable: [`.env.example`](../.env.example) in the repository root.
Deployment instructions: `docs/PROTOCOL_DEPLOYMENT.md`, `docs/ENTERPRISE_DEPLOYMENT.md`, `deploy/openshift/README.md` and `deploy/cloudflare/README.md`.

Main groups:

| Group | Variables |
| --- | --- |
| Issuer trust | `RIVICQ_TRUSTED_ISSUER_KEYS` |
| External-route auth | `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL`, `RIVICQ_API_KEYS`, `RIVICQ_OIDC_ISSUER`, `RIVICQ_OIDC_AUDIENCE`, `RIVICQ_OIDC_JWKS_URL`, `RIVICQ_OIDC_REQUIRED_SCOPE` |
| Rate limiting | `RIVICQ_RATE_LIMIT_PER_MINUTE`, `RIVICQ_REDIS_URL` |
| eIDAS / TON connectors | `RIVICQ_EIDAS_VALIDATION_URL`, `RIVICQ_EIDAS_API_KEY`, `RIVICQ_EIDAS_TIMEOUT_MS`, `RIVICQ_TON_API_URL`, `RIVICQ_TON_API_KEY`, `RIVICQ_NOTCOIN_JETTON_MASTER` |
| Research enclave keys | `RIVICQ_ENCLAVE_PRIVATE_JWK`, `RIVICQ_ENCLAVE_SIGNING_KEY` |
| Enterprise control plane | `RIVICQ_ENTERPRISE_STORE`, `RIVICQ_ENTERPRISE_DB_PATH`, `RIVICQ_ENTERPRISE_SESSION_SECRET`, `RIVICQ_ENTERPRISE_MASTER_KEY`, `RIVICQ_ENTERPRISE_SIGNUP`, session/TTL/quota settings |

Call out in particular, when deploying the enterprise control plane:

- `RIVICQ_ENTERPRISE_SESSION_SECRET` (at least 24 characters) and `RIVICQ_ENTERPRISE_DB_PATH` (self-hosted Node) are mandatory in production; missing values fail closed with `503 ENTERPRISE_STORE_UNAVAILABLE`.
- `RIVICQ_ENTERPRISE_MASTER_KEY` is required before registering issuers; losing it makes sealed issuer keys unreadable.
- On Cloudflare Workers, set `RIVICQ_ENTERPRISE_STORE=d1`, bind `ENTERPRISE_DB` in `apps/web/wrangler.jsonc`, and set secrets with `wrangler secret put` (never in `vars`).

## 3. Environment-scoped secrets

`deploy-cloudflare.yml` and `cd.yml` run jobs inside GitHub environments (`development`, `staging`, `production`). GitHub environments are not created by this repository. Until an owner creates them and configures protection rules in the repository settings, those jobs have no reviewer/wait-timer gate. See [GITHUB_SETUP.md](GITHUB_SETUP.md) for the complete checklist.

## 4. Hygiene rules

- Never commit real secrets, `.env`, `.env.local`, `.env.*` files (except `.env.example`), `wrangler` `.dev.vars`, kubeconfigs or private keys.
- Prefer separate least-privilege tokens for Worker deployment and Cloudflare zone hardening, scoped to the minimum account/zone.
- Rotate a secret immediately if it is exposed; rotate `RIVICQ_ENTERPRISE_SESSION_SECRET` to invalidate all sessions, and note that changing `RIVICQ_ENTERPRISE_MASTER_KEY` requires re-wrapping issuer keys (not implemented yet).
- Use GitHub environment protection rules for `production` before enabling tag/manual deployments.
