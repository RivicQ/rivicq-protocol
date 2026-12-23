# Enterprise console & API

The RivicQ Enterprise control plane is an organisation-level management and verification service for privacy-preserving credentials. It ships in the separate `enterprise/` workspace (`@rivicq/enterprise`) and as a browser console at `/enterprise` backed by the versioned API at `/api/enterprise/v1`.

> **Status: controlled pilot.** The enterprise console and API are functional and covered by automated tests, but they are **not independently audited**, use **software-managed issuer keys**, and are **not intended for regulated identity data**. See [Known Limitations](KNOWN_LIMITATIONS.md) and [Enterprise security](ENTERPRISE_SECURITY.md).

## Relationship to the open-source platform

| Surface | License | Location |
| --- | --- | --- |
| Protocol core, SDK, public API v1, demo web app, docs | MIT | `packages/`, `apps/`, `docs/` |
| Enterprise control plane (`@rivicq/enterprise`, console, `/api/enterprise/v1`) | Source-available proprietary (evaluation; production/hosted use requires an agreement) — see `enterprise/LICENSE` | `enterprise/`, `apps/web/src/app/enterprise/`, `apps/web/src/app/api/enterprise/v1/` |

The open-source engine remains fully usable without the enterprise package. The enterprise package depends on `@rivicq/protocol-core` for credential issuance and presentation verification rather than duplicating cryptography.

## Architecture

```
Browser console (/enterprise, React client)
        │  same-origin fetch, httpOnly session cookie + CSRF double-submit
        ▼
Next.js route handlers (/api/enterprise/v1/*, Node runtime)
        │  withEnterprise(): method check → rate limit → auth → CSRF → 96 KiB body cap → error mapping → no-store/noindex
        ▼
EnterpriseService (domain rules, RBAC, quotas, audit, verification pipeline)
        │
        ├── EnterpriseStore (SQL persistence, atomic challenge consumption, optimistic status-list updates)
        │       ├── createSqliteDriver(file)  → node:sqlite (self-hosted / pilot)
        │       └── createD1Driver(binding)   → Cloudflare D1 adapter
        │
        ├── crypto.ts (PBKDF2-SHA256 passwords, HMAC session tokens, API key hashing, AES-256-GCM sealed issuer keys)
        ├── compliance.ts (framework catalog, 13 evidence-backed controls, pure report evaluator)
        └── @rivicq/protocol-core (issueCredential, verifyCredentialPresentation, canonical payloads, secp256k1)
```

### Package layout (`enterprise/src/`)

| File | Responsibility |
| --- | --- |
| `types.ts` | Roles, permissions, entities (`Organization`, `User`, `Project`, `Issuer`, `IssuerKey`, `Verifier`, `TrustPolicy`, `CredentialRecord`, `StatusList`, `ApiKeyRecord`, `AuditEvent`, `UsageSummary`) and pilot warning text |
| `rbac.ts` | Role → permission matrix, `can`/`assertCan`, effective permissions for scoped API keys |
| `crypto.ts` | Password hashing (PBKDF2-SHA256, 310,000 iterations), session token signing, CSRF tokens, API key generation/hashing, AES-256-GCM sealing with HKDF-derived key, secp256k1 detached sign/verify, canonical payload encoding |
| `db.ts` | SQL schema DDL, `SqlDriver` interface, SQLite driver (`node:sqlite`), D1 driver adapter |
| `store.ts` | Typed persistence methods, atomic `consumeChallenge`, optimistic concurrency on status-list bit updates, audit/verification aggregates, usage counters, quotas |
| `compliance.ts` | Pure compliance evaluator: framework catalog (`NIST-CSF`, `DORA`, `NIS2`, `GDPR`, `SOC2`, `ISO-27001`), 13 control definitions with evidence evaluators, framework alias normalization/filtering and report assembly (`evaluateCompliance`) |
| `service.ts` | `EnterpriseService`: signup/login/invites/sessions, members, projects, issuers, policies, verifiers, credentials, challenges, verification pipeline, API keys, audit, compliance reports, usage, quotas |
| `index.ts` | Public exports (service, store, RBAC, crypto, compliance types/evaluator) |

### Data model

Tables: `organizations`, `users`, `sessions`, `projects`, `issuers`, `issuer_keys`, `verifiers`, `policies`, `credentials`, `status_lists`, `api_keys`, `challenges`, `audit_events`, `usage_counters`, `quotas`.

Privacy properties enforced by schema and code:

- **No holder attribute values are stored.** The `credentials` table stores identifiers, schema name, holder public key, timestamps, status-list location and index — never the attributes or vault.
- **The attribute vault is returned once** in the issue response (`POST /credentials`), encrypted for each attribute opening by `@rivicq/protocol-core`, and is never persisted. A lost vault cannot be recovered by the server.
- **Secrets are stored hashed or sealed**: passwords (PBKDF2), session IDs (HMAC token contains the ID; sessions table stores the ID and hashes of client metadata), API keys (SHA-256 hash plus prefix), invite tokens (hash), issuer private keys (AES-GCM sealed; plaintext exists only in memory during signing).
- **Audit metadata is allowlisted and bounded.** `safeMeta` strips secret-like keys and `sanitizeAuditReason` removes quoted values from verification failure reasons before storage.
- **IP addresses and user agents are not stored raw** — only salted SHA-256 hashes are kept on sessions and auth audit events.

## Authentication and sessions

- **Password accounts.** Signup creates an organisation, owner user, and a default `sandbox` project. Signup is controlled by `RIVICQ_ENTERPRISE_SIGNUP` (`enabled` / `disabled`); it defaults to enabled outside production and disabled in production unless explicitly enabled.
- **Passwords** are hashed with PBKDF2-SHA256 (310,000 iterations, 16-byte random salt, constant-time compare). Minimum length is 12 characters.
- **Sessions** are opaque HMAC-SHA256 tokens (`<sessionId>.<mac>`) with a 12-hour default TTL (`RIVICQ_ENTERPRISE_SESSION_HOURS`). The token is set in an `HttpOnly`, `SameSite=Lax` cookie (`rq_ent_session`), with `Secure` set automatically for HTTPS requests. Logout revokes the server-side session record.
- **CSRF protection** for cookie-authenticated mutations uses double-submit: a readable `rq_ent_csrf` cookie must match the `x-rivicq-csrf` header using a constant-time comparison. Missing or mismatched values return `403 CSRF_FAILED`. API-key requests are exempt because they do not rely on ambient cookies.
- **Invitations** are single-use tokens (hashed at rest, 72-hour expiry, minimum 12-character password on acceptance). Acceptance logs the user in and is audited (`auth.invite_accepted`). Invitation delivery is manual: the console displays the link once for the admin to share.
- **Multi-organisation login** requires `orgSlug` when the same email is active in more than one organisation; otherwise login can omit it.

### API keys

- Machine clients authenticate with the `x-api-key` header. Tokens use the format `rq_live_<12-hex-prefix>_<secret>` and are shown once; only a SHA-256 hash and the prefix are stored.
- Each key has a **role** no higher than the creator's role, optional **scopes** that narrow the role's permissions (intersection), optional **expiry** (1–730 days), and can be revoked immediately. Revocation and last use are tracked; revoked keys return `401 INVALID_API_KEY`.
- API keys can call the same organisation endpoints as sessions (except session-only auth endpoints); they bypass CSRF checks and are subject to project scoping when `projectId` is set on the key.
- Note: API key authentication shares the per-IP request rate limit with the console. Production deployments that serve machine clients from fixed egress IPs should raise `RIVICQ_RATE_LIMIT_PER_MINUTE` and/or place keys behind an API gateway.

## RBAC

Seven roles map to explicit permissions (`enterprise/src/rbac.ts`):

| Role | Summary |
| --- | --- |
| `owner` | All permissions, including organisation management, member management, billing view, security, API keys and policy publishing |
| `admin` | All operational permissions (same permission set as owner in this pilot) |
| `security_admin` | Read-only across resources plus `security.manage`, `apikey.manage`, `member.manage` |
| `issuer_admin` | Issuer lifecycle, policy read, credential issue/read/revoke, usage read |
| `verifier_admin` | Verifier lifecycle, policy manage/publish, verification create/read, usage read |
| `developer` | Read configuration and verification results, create verifications, read API-key metadata and usage; no management permissions |
| `auditor` | Read-only access to all resources including audit, API keys metadata and usage |

Enforcement details:

- The service layer calls `authorize(actor, permission)` on every operation. Routes and UI hide controls the role cannot use, but the service layer is the authority.
- Role changes require `member.manage`; actors can never assign a role higher than their own (`ROLE_RANK`), admins cannot change or disable owners, and only an owner can grant `owner`. The last active owner cannot be demoted or disabled (`409 LAST_OWNER`), so ownership handover requires promoting a second member to owner first (ownership cannot be granted through an invitation).
- Disabling a member blocks their existing sessions at validation time (session lookup requires `user.status === 'active'`) and prevents new logins; session rows are not proactively deleted. Disabled organisations fail closed for sessions.
- Scoped API keys compute effective permissions as the intersection of the key's role permissions and its scopes. Project-bound keys are restricted to their project's challenges and records.

## Issuer lifecycle and key management

- **Register issuer** (`POST /issuers`): requires `issuer.manage`, creates an issuer DID (`did:rivicq:issuer:<id>`), a status list slot, and a secp256k1 signing key sealed at rest with the configured master key (AES-256-GCM, HKDF-derived encryption key, context binding). If `RIVICQ_ENTERPRISE_MASTER_KEY` is absent, registration fails closed with `503 KMS_NOT_CONFIGURED`.
- **Master key** must be at least 16 characters at runtime; provide it as a high-entropy secret via environment/secret manager. Losing it makes sealed issuer keys unrecoverable; rotating it requires re-issuing issuer keys (no built-in re-wrap tooling in this build).
- **Rotate key** (`PATCH /issuers/:id {action:"rotate"}`): requires `issuer.key.rotate`; marks the previous active key `retired` and creates a new sealed key. Credentials signed by the retired key remain verifiable because lookup is by `issuerPublicKey` for that issuer; new credentials use the active key.
- **Disable/enable issuer** (`PATCH /issuers/:id {action:"disable"|"enable"}`): requires `issuer.disable`; verifications for credentials from a disabled issuer return `valid:false` with reason `issuer_disabled`.
- **Signed status list** (`GET /issuers/:id/status-list`): returns the issuer's status-list record, bit length, version, and a signed token (`<base64url(canonical JSON payload)>.<signature>`) with payload `typ: "rivicq-status-list+jwt"`, issuer DID, status-list id, bitstring, version and a one-hour expiry, signed by the issuer's active key with secp256k1 detached signature and verifiable with `verifyStatusListToken(token, publicKey)`. Revoked credentials set their status bit and increment the list version (optimistic concurrency in `updateStatusListBits`).
- **Status list footprint:** default 16,384 bits per issuer (`RIVICQ_ENTERPRISE_STATUS_LIST_BITS`). Each credential is allocated a random bit index at issuance. This hides position correlation only probabilistically and is **not** a full unlinkability mechanism; it is documented as a pilot limitation.
- **External KMS/HSM:** not implemented. Issuers configured for an external provider return `501 EXTERNAL_SIGNER_REQUIRED`; the pilot supports only the software provider.

## Trust policies and verifiers

- **Trust policies** (`POST /policies`) start as `draft`. Rules support `allowedIssuerIds`, `allowedSchemas`, `requiredAttributes`, `requireStatusList`, `maxCredentialAgeDays` and `allowDemoIssuers`. Revising a policy (`PATCH` with `rules`) increments the version and returns it to draft; publishing (`PATCH {action:"publish"}`) makes it enforceable. Verification against a non-published policy returns `409 POLICY_NOT_PUBLISHED`.
- **Verifier applications** (`POST /verifiers`) bind a name and optional published policy. A disabled verifier cannot issue challenges. `PATCH /verifiers/:id` updates the policy binding or status.
- Policy evaluation order in `verifyPresentation`: challenge validity/nonce → challenge single-use consumption → policy location/status → issuer active → issuer key trusted → policy issuer allowlist → schema allowlist → max age → credential revocation/expiry → status-list bit → core presentation verification (signature, commitment, selective disclosure, nonce binding) → required attributes → result + audit.

## Credential issuance and verification

1. **Challenge:** `POST /challenges` (session or API key) with optional `verifierId` creates a 32-byte random nonce, stores only `sha256(nonce)` with the challenge ID, sets a TTL (default 300 s), and increments the daily `challenge` usage counter. Verifier selection binds the policy to the challenge.
2. **Presentation:** the holder builds the presentation **client-side** with `@rivicq/protocol-core`'s `presentCredential`, disclosing selected attributes and binding the nonce. The server never sees the vault or undisclosed attributes.
3. **Verification:** `POST /verify` takes `challengeId`, `nonce` and `presentation`.
   - Early checks: challenge exists; active API-key project scope matches; not already consumed/expired (logged as `verification.replay_rejected`, `409 CHALLENGE_CONSUMED`); nonce hash matches (logged as `verification.nonce_mismatch`, `409 NONCE_MISMATCH`).
   - Single-use consumption is atomic: `UPDATE challenges SET consumed_at = ? WHERE org_id = ? AND id = ? AND consumed_at IS NULL AND expires_at > ? AND nonce_hash = ?`. Under concurrent replays across replicas sharing the database, exactly one request can consume the challenge (covered by a two-replica concurrency test).
   - Policy checks and status-list checks run before core verification. Failures return `200 {valid:false, reason}` (not an HTTP error) and are audited as `verification.completed` with outcome `denied`.
   - Success returns `valid:true`, `requestId`, disclosed attribute names (never values), issuer/policy IDs and duration.
4. **Revocation:** `DELETE /credentials/:id` requires `credential.revoke`; marks the credential revoked, sets the status-list bit (optimistic version check, retried on conflict), and audits `credential.revoked`. Verification then fails with `credential_revoked`, and `requireStatusList` policies also fail with `status_list_revoked`.
5. **Expiry:** credentials expire after `expiresInDays` (default `RIVICQ_ENTERPRISE_CREDENTIAL_TTL_DAYS` = 365) and are lazily marked expired.

## Quotas and usage

- Per-organisation daily counters (`usage_counters`) cover `verification`, `issuance` and `challenge`, each with a configurable daily limit (`quotas`).
- Defaults come from `RIVICQ_ENTERPRISE_QUOTA_VERIFICATION` (1000), `RIVICQ_ENTERPRISE_QUOTA_ISSUANCE` (500), `RIVICQ_ENTERPRISE_QUOTA_CHALLENGE` (5000) when no per-organisation quota row exists; owners/admins can set explicit limits with `POST /quotas` (including `0` to block a metric).
- Exceeding a quota returns `429 QUOTA_EXCEEDED` and is checked at challenge creation (challenge), issuance, and verification (verification). Challenge creation does not consume verification quota; verification consumes it before cryptographic checks.
- `GET /usage` returns today's counters vs limits plus per-project breakdown for users with `usage.read`.

## Audit log

`GET /audit?limit=&before=` returns newest-first organisation events for users with `audit.read`. Event fields: actor type (`user`/`api-key`/`system`), actor ID, action, target type/ID, outcome, allowlisted metadata, timestamp. Actions include: `organization.created`, `auth.login`, `auth.invite_accepted`, `member.invited`, `member.role_changed`, `project.created`, `issuer.registered`, `issuer.key_rotated`, `issuer.disabled`, `issuer.enabled`, `policy.created`, `policy.revised`, `policy.published`, `verifier.created`, `verifier.updated`, `credential.issued`, `credential.revoked`, `verification.completed`, `verification.replay_rejected`, `verification.nonce_mismatch`, `apikey.created`, `apikey.revoked`, `quota.updated`. The audit log is append-only by application convention (no update/delete API); it is not a tamper-evident ledger and is not exported automatically.

## Compliance report

`GET /compliance?framework=...` returns an evidence-backed **self-assessment** for sessions and API keys holding `audit.read` (owner, admin, security_admin and auditor). It aggregates only what the organisation actually has — member roles/status, issuers and active/retired keys, published policies, verifiers, credential/revocation counts, API-key scope/expiry validity, audit-action totals, and `verification.completed` outcomes grouped by outcome and reason — into 13 controls mapped indicatively to six frameworks: `NIST-CSF`, `DORA`, `NIS2`, `GDPR`, `SOC2` and `ISO-27001`.

| Domain | Control | Evaluated evidence |
| --- | --- | --- |
| Governance | `GOV-01` | At least one active owner; last-owner protection is enforced by the service |
| Access control | `ACC-01` | Every active API key is role-valid, within its role's scopes and carries an expiry |
| Access control | `ACC-02` | MFA/SSO, lockout and recovery — not implemented (password-only pilot) |
| Cryptography | `CRY-01` | External KMS/HSM key custody — not implemented (software-sealed keys only) |
| Cryptography | `CRY-02` | Every active issuer has an active key and status list (not applicable with no active issuers) |
| Cryptography | `CRY-03` | Active key algorithms; partial because only secp256k1 is supported and no post-quantum path exists |
| Privacy | `PRV-01` | Verification outcomes are value-free; attribute values are neither returned nor stored |
| Privacy | `PRV-02` | Attribute vaults and holder private keys remain client-side; credential schema stores no attributes |
| Privacy | `PRV-03` | Data-subject access/erasure, retention schedule and legal review — not implemented |
| Audit and monitoring | `AUD-01` | Audit events exist, action coverage, and verification/replay/nonce rejection counts |
| Audit and monitoring | `AUD-02` | Tamper-evident storage, SIEM export and retention — not implemented |
| Assurance | `AST-01` | Independent audit, penetration test or certification — not implemented |
| Resilience | `RES-01` | Backup, high availability and point-in-time recovery — not implemented; reports active persistence driver |

Each control returns `met`, `partial`, `not_met` or `not_applicable`, its evidence object, explicit `gaps`, and framework references. `summary.overall` is `gaps_identified` whenever any control is `not_met` (so the pilot report is `gaps_identified` by design), `partial` when only partial gaps remain, `met` when every applicable control is met, and `not_applicable` when no controls are in scope. Framework rollups count only the controls returned in that report.

`framework` accepts repeated or comma-separated values and common aliases (`ISO27001` / `ISO/IEC 27001`, `NIST-CSF-2.0`, `AICPA-SOC2`, `NIS2-DIRECTIVE`); canonical order is `NIST-CSF`, `DORA`, `NIS2`, `GDPR`, `SOC2`, `ISO-27001`. Unknown values return `422 UNKNOWN_FRAMEWORK` with bounded details. The response is explicitly labelled `assurance: "self-assessment"` with a disclaimer and limitations list, never contains emails, names, attribute values, vaults, holder keys, API-key tokens or audit metadata, and does not create audit events. Framework references are indicative mappings — not a legal opinion, certification or independent audit.

## API summary (`/api/enterprise/v1`)

All responses are JSON with `cache-control: no-store`, `x-robots-tag: noindex` and `x-request-id`. Errors use `{ "error": { "code", "message", "requestId", "details?" } }`. Bodies are capped at 96 KiB.

| Method & path | Auth | Purpose |
| --- | --- | --- |
| `POST /auth/signup` | public (if enabled) | Create organisation + owner session |
| `POST /auth/login` | public | Password login (with optional `orgSlug`) |
| `POST /auth/logout` | session | Revoke session and clear cookies |
| `GET /auth/session` | session | Current user, organisation, permissions |
| `POST /auth/accept-invite` | public | Set password from invite token and open a session |
| `GET /org` | session or key | Overview: organisation, projects, counts, usage, setup checklist, recent audit |
| `PATCH /org` | session or key | Rename organisation |
| `GET /members`, `POST /members` | session or key | List members / create invitation |
| `PATCH /members/:id` | session or key | Change role or active/disabled status |
| `GET /projects`, `POST /projects` | session or key | List / create projects |
| `GET /issuers`, `POST /issuers` | session or key | List issuers with keys/status list / register issuer |
| `PATCH /issuers/:id` | session or key | Rotate key, disable or enable issuer |
| `GET /issuers/:id/status-list` | session or key | Signed status-list token |
| `GET /verifiers`, `POST /verifiers` | session or key | List / create verifier applications |
| `PATCH /verifiers/:id` | session or key | Re-bind policy or toggle status |
| `GET /policies`, `POST /policies` | session or key | List / create draft policies |
| `PATCH /policies/:id` | session or key | Revise rules or publish |
| `GET /credentials`, `POST /credentials` | session or key | List / issue credential (returns one-time vault) |
| `DELETE /credentials/:id` | session or key | Revoke credential and set status-list bit |
| `POST /challenges` | session or key | Create single-use verification challenge |
| `POST /verify` | session or key | Verify a presentation |
| `GET /audit` | session or key | Audit events (limit ≤ 500, cursor `before`) |
| `GET /compliance` | session or key (`audit.read`) | Evidence-backed self-assessed compliance report; optional `framework` filter/aliases |
| `GET /api-keys`, `POST /api-keys` | session or key | List keys / create key (token shown once) |
| `DELETE /api-keys/:id` | session or key | Revoke API key |
| `GET /usage`, `POST /quotas` | session or key | Usage summary / set daily quota |

Rate limiting: `/api/enterprise/v1/*` reuses the platform token bucket (`takeToken`, default 60 requests/minute per client IP or Redis-backed shared bucket when `RIVICQ_REDIS_URL` is set). Set `RIVICQ_RATE_LIMIT_PER_MINUTE` higher (up to 6,000) for busy consoles, machine clients and automated tests.

## Browser console (`/enterprise`)

The console is a client-rendered workspace rendered outside the main app shell:

- **Unauthenticated:** sign-in / create-organisation panel with pilot-scope warnings.
- **Overview:** counts (issuers, keys, verifiers, policies, credentials, members, challenges, today's verifications/issuances), pilot setup checklist, daily usage bars, recent audit events.
- **Issuers:** register, view one-time public key/kid, rotate key, enable/disable, fetch signed status-list token.
- **Policies:** create draft from rules (issuers, schemas, required attributes, freshness, status-list requirement), revise, publish.
- **Verifiers:** create for a published policy, re-bind policy, enable/disable.
- **Credentials:** generate a holder keypair in-browser (optional), issue a credential, view/download the one-time credential + vault + holder private key, hand it to the verification simulator in memory, list and revoke credentials.
- **Verify:** pick a verifier, create a challenge, build the presentation locally with the holder key, choose disclosed attributes, submit, and see accepted/rejected verdict with reason, request ID and timing.
- **Audit:** filterable event table with cursor pagination.
- **Compliance:** self-assessment disclaimer, summary counts, verification outcomes with rejection reasons, framework coverage cards, all 13 controls with status badge, evidence JSON and explicit gaps, and scope/limitations; visibly reports `gaps_identified` in the pilot.
- **API keys:** list, create with role + scopes + expiry (token shown once), revoke.
- **Team:** list members, invite via one-time link, change roles, disable/enable.
- **Settings:** rename organisation, view projects and account boundary, view/set daily quotas.
- **Invite acceptance:** `/enterprise/invite?token=…` sets a password and opens a session.

## Local development and verification

```bash
# Generate a master key (>=16 chars) and session secret (>=24 chars)
export RIVICQ_ENTERPRISE_SESSION_SECRET="$(openssl rand -hex 32)"
export RIVICQ_ENTERPRISE_MASTER_KEY="$(openssl rand -hex 32)"
export RIVICQ_ENTERPRISE_SIGNUP=enabled
export RIVICQ_ENTERPRISE_DB_PATH="$PWD/.data/enterprise.db"
export RIVICQ_RATE_LIMIT_PER_MINUTE=600   # avoid throttling scripted flows

npm run build -w @rivicq/web
npm run start -w @rivicq/web -- -p 3100
# open http://127.0.0.1:3100/enterprise
```

Automated checks:

```bash
npm run test:enterprise                 # 35 service/store/crypto/security/D1-adapter/compliance tests
node scripts/enterprise-smoke.mjs       # 43 HTTP checks against a running server (needs env above)
# UI smoke needs playwright-core available (PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs)
node scripts/enterprise-ui-smoke.mjs    # 26 browser checks (signup → verify → revoke → invite → compliance → RBAC)
```

The HTTP smoke script exercises signup, issuer registration, policy publish, verifier binding, issuance, valid verification, replay rejection, nonce mismatch, tamper rejection, CSRF rejection, scoped/revoked API keys, revocation, audit contents, the compliance report (auth/RBAC, framework filters/aliases, unknown framework `422`, method `405`, privacy and evidence accuracy), login/logout, and inspects the SQLite file to confirm holder attribute values, vault data and key material are absent.

## Known limitations (pilot)

- **Not independently audited.** No formal security review, penetration test or certification has been performed. Do not use for regulated identity, financial or health data.
- **Software-managed keys only.** Issuer keys are sealed with an environment-provided master key; there is no HSM/external KMS integration (`501 EXTERNAL_SIGNER_REQUIRED`), no key re-wrap/rotation tooling for the master key, and no per-tenant envelope keys.
- **D1 adapter not verified live.** The Cloudflare D1 driver is implemented against the D1 binding interface and shares the SQL store, but it has not been exercised against a real Cloudflare D1 database in this environment; SQLite is the verified store. See [Enterprise deployment](ENTERPRISE_DEPLOYMENT.md).
- **Single-use challenges rely on database atomicity.** With SQLite on a single node this is sound; across multiple nodes it requires a shared database (D1 or a future Postgres adapter) with the same conditional UPDATE semantics.
- **Rate limiting is per-instance in memory** unless `RIVICQ_REDIS_URL` is configured. Console sessions behind shared NAT can exhaust the default 60/min if not tuned.
- **Invitations are not emailed.** Admins copy the one-time link manually.
- **No billing, subscription or payment enforcement.** Plan/quotas are configuration and audit fields only; see [Enterprise pricing](ENTERPRISE_PRICING.md) for commercial packaging.
- **No self-service SSO/SAML/OIDC** in the enterprise console; passwords only.
- **Status-list privacy is partial.** Random bit index reduces trivial linkability but does not provide full unlinkability or anonymised credentials; the status-list token is signed with the same issuer key.
- **Audit log is not tamper-evident.** It is append-only by application design and scoped per organisation; there is no hash chain, WORM storage or external streaming.
- **No consent/DSAR tooling, data residency controls, backups, retention jobs or session management UI** (members can only sign out their current session; admin-side session listing/revocation is not exposed in the console).
- **One organisation per user email per slug at signup; multi-org membership is limited to invites** (login supports `orgSlug` disambiguation).
- **Holder wallet UX is out of scope**: the console can generate a test keypair in-browser and the verification simulator accepts pasted credential/vault/key, but there is no persistent holder wallet or mobile flow.
