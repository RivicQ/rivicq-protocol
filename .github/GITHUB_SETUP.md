# GitHub Repository Setup Checklist

**Applies to:** v0.2.0-pilot.1
**Purpose:** describe what is already managed in Git and what an owner must still configure in GitHub repository settings. Remote settings cannot be changed over SSH, and this environment has no GitHub API token, so items below are not claimed as applied.

> The previous `.github/environments.yml` was a legacy pseudo-configuration that GitHub does not read and referenced Crosschain Hub teams/branches. It has been removed; use this document and the real GitHub Settings UI/API instead.

## 1. Files already present in the repository

| Concern | Files |
| --- | --- |
| CI / tests / build / docs validation | `.github/workflows/ci.yml` |
| Security scanning | `.github/workflows/security.yml`, `.github/workflows/scorecard.yml`, `.gitleaks.toml`, `SECURITY.md` |
| Docs site publishing | `.github/workflows/pages.yml`, `scripts/build-github-pages.mjs`, `site/` |
| Release, signing and promotion | `.github/workflows/release.yml`, `.github/workflows/cd.yml` |
| Cloudflare deploy / edge hardening | `.github/workflows/deploy-cloudflare.yml`, `.github/workflows/cloudflare-security.yml`, `scripts/cloudflare-harden.mjs`, `deploy/cloudflare/README.md` |
| Legacy prototype (manual only) | `.github/workflows/legacy-ci.yml` |
| Dependency updates | `.github/dependabot.yml` |
| Secrets reference | `.github/SECRETS.md`, `.env.example` |
| Community / review workflow | `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/*`, `.github/CODEOWNERS` |
| Runtime docs | `README.md`, `docs/REPOSITORY_STRUCTURE.md`, `docs/INTEGRATIONS.md` |

## 2. Owner actions in GitHub Settings

### 2.1 Repository overview and right-side About panel

GitHub's repository landing page renders the README from the default branch, while the right-side **About** panel reads metadata that is not stored in Git. The last remote API check returned `"homepage": null` and the legacy placeholder description, so the website link is absent. Apply these in **Settings → General → Repository details** (or use `gh repo edit`):

- **Description:** `Privacy-preserving verification with ZK proofs, selective-disclosure credentials and a versioned API. v0.2.0-pilot.1 controlled pilot.`
- **Website:** `https://rivicq.github.io/rivicq-protocol/`
- **Topics:** `zero-knowledge`, `privacy`, `verifiable-credentials`, `selective-disclosure`, `cryptography`, `merkle-tree`, `schnorr`, `typescript`, `nextjs`, `identity`, `compliance`
- **Social preview:** optional; upload a repository preview image if desired.
- Keep the default branch on `main` and merge the documentation/structure update into `main` so the repository overview shows the current README, `docs/REPOSITORY_STRUCTURE.md` and `docs/INTEGRATIONS.md` links.

```bash
gh repo edit RivicQ/rivicq-protocol \
  --description "Privacy-preserving verification with ZK proofs, selective-disclosure credentials and a versioned API. v0.2.0-pilot.1 controlled pilot." \
  --homepage "https://rivicq.github.io/rivicq-protocol/" \
  --add-topic zero-knowledge --add-topic privacy --add-topic verifiable-credentials \
  --add-topic selective-disclosure --add-topic cryptography --add-topic merkle-tree \
  --add-topic schnorr --add-topic typescript --add-topic nextjs --add-topic identity \
  --add-topic compliance
```

API equivalent: `PATCH /repos/RivicQ/rivicq-protocol` with JSON fields `homepage`, `description` and `topics` (array). Repository metadata cannot be changed over SSH.

### 2.2 Branch protection / ruleset for `main`

Create a ruleset (or classic branch protection rule) for `main` with:

- Require a pull request before merging; require at least one approval.
- Require review from Code Owners (after confirming the owner/team in `.github/CODEOWNERS` has write access).
- Dismiss stale approvals when new commits are pushed.
- Require conversation resolution before merging.
- Require status checks to pass and require branches to be up to date. After the first workflow runs, select at least:
  - `Typecheck, test, lint and build` (from `CI` — the `verify` job name)
  - `npm audit (production dependencies)`
  - `CodeQL (JavaScript/TypeScript)`
  - `Secret scan`
  - `Build image and scan with Trivy`
  - `Generate SBOM`
- Block force pushes and branch deletion.
- Optionally require signed commits and linear history.
- Restrict who can push to `main` to maintainers/release automation.
- Optional: protect version tags `v*` against updates/deletions via a tag ruleset; the release workflow triggers on `v*`.

### 2.3 Environments (required for approval gates)

The workflows `deploy-cloudflare.yml` and `cd.yml` reference GitHub environments. **If an environment does not exist in repository Settings → Environments, the job runs without reviewer or wait-timer protection.** Create:

| Environment | Used by | Protection rules | Allowed deployment branches/tags | Secrets |
| --- | --- | --- | --- | --- |
| `production` | `deploy-cloudflare.yml` (default), `cd.yml` promotion | Required reviewers (at least engineering + security owner), optional wait timer 15–30 min, prevent self-review if available | Branch `main`; tag `v*` | `CLOUDFLARE_API_TOKEN` (Worker deploy scope), `CLOUDFLARE_ACCOUNT_ID` |
| `staging` | `deploy-cloudflare.yml`, `cd.yml` promotion | Required reviewer (one maintainer), optional wait timer 0–5 min | Branch `main`; tag `v*` | `CLOUDFLARE_API_TOKEN` (Worker deploy scope), `CLOUDFLARE_ACCOUNT_ID` |
| `development` | `deploy-cloudflare.yml` (`development` choice) | Restrict deployment branches to `main` (or the chosen dev branch); reviewers optional | Branch `main` | `CLOUDFLARE_API_TOKEN` (Worker deploy scope), `CLOUDFLARE_ACCOUNT_ID` |

Also create repository-level secrets used outside environments:

- `CLOUDFLARE_ZONE_ID` — for `cloudflare-security.yml --apply`.
- `CLOUDFLARE_API_TOKEN` — zone settings token for `cloudflare-security.yml --apply`. Prefer a separate zone-scoped token; if a repository-level Workers token exists, `deploy-cloudflare.yml` may fall back to it when no environment secret is set.

Do **not** add legacy Crosschain Hub secrets (AWS, Docker Hub, Slack/Discord, crates.io, `KUBECONFIG_ENTERPRISE`, Codecov); they are unused. Full details are in `.github/SECRETS.md`.

### 2.4 GitHub Pages

- Settings → Pages → Build and deployment → Source: **Deploy from a branch**.
- Branch: `gh-pages`, folder: `/ (root)`.
- The `pages.yml` workflow builds `_site` and force-pushes it to `gh-pages`, then requests a Pages build via the API. Enabling Actions-sourced Pages instead would conflict with this workflow.
- Expected site: `https://rivicq.github.io/rivicq-protocol/`. Custom domain is optional and not configured here.

### 2.5 Actions settings

- Enable GitHub Actions for the repository.
- Allow the marketplace actions used by the workflows (`actions/*`, `docker/*`, `aquasecurity/*`, `anchore/*`, `sigstore/*`, `softprops/*`, `ossf/*`, `dtolnay/*`, `cloudflare/wrangler-action`).
- Default workflow token permissions: **Read repository contents and packages** (workflows declare their own elevated permissions where required).
- Require approval for first-time contributors' workflows (recommended).
- Dependabot is configured for npm, GitHub Actions and Docker; review and merge its PRs manually.

### 2.6 Security features

- Enable **Dependabot alerts** and **Dependabot security updates**.
- Enable **Code scanning** (CodeQL/Trivy/Scorecard rely on SARIF uploads). Code scanning needs GitHub Advanced Security on private repositories; without it, SVGs/uploads may be unavailable.
- Enable **Secret scanning** and **push protection**.
- Enable **Private vulnerability reporting** so `SECURITY.md` reporting works; confirm the security contact at `rivicq.com` is monitored.
- Enable branch/tag protections above; consider enabling "Require deployments to use environments" for workflows.
- Optionally enable immutable releases if available for the account.

### 2.7 Issue and PR workflow

- Create labels used by templates if they do not exist: `bug`, `enhancement`, `integration` (recommended extras: `docs`, `security`, `legacy`).
- Confirm `.github/CODEOWNERS` owner (`@rivic-q`) has write access, or replace it with an organisation team such as `@RivicQ/maintainers` that does.
- Optionally disable the wiki/projects if unused; documentation lives in `docs/` and GitHub Pages.

## 3. Verification after applying settings

1. Open the repository home page and confirm the right-side **About** panel shows the website link and topics, and the README overview shows the current documentation links.
2. Open a test PR and confirm CI, Security, CodeQL, secret scan and container scan report required checks.
3. Confirm the Pages workflow publishes and the Pages build API succeeds.
4. Run `cloudflare-security` with `apply=false` first; only an owner should approve `apply=true`.
5. Confirm `deploy-cloudflare` and `cd` wait for environment approval before running.
6. Verify branch protection blocks direct pushes to `main` and force pushes.

## 4. What this repository environment can and cannot verify

- Verified locally: workflow content, docs build, Pages site generation, tests, lint, typecheck and application build.
- Not verified here: GitHub remote settings (branch protection, environments, Pages source, Actions permissions, security features, Dependabot PR merging), Cloudflare/D1/OpenShift live deployments, and image signing/promotion execution.
