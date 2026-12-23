# Contributing to RivicQ Protocol

Thank you for helping improve RivicQ Protocol. This repository is a controlled-pilot release: honesty about what works, what is experimental and what is not implemented is a core engineering requirement.

## Before you start

Read these first:

- [Repository structure and frontend/backend split](docs/REPOSITORY_STRUCTURE.md) — where code lives and which boundaries must not be crossed.
- [Integrations overview](docs/INTEGRATIONS.md) — existing, config-gated, planned and explicitly absent integrations.
- [Feature implementation matrix](docs/FEATURE_IMPLEMENTATION_MATRIX.md) — status labels and evidence.
- [Security policy](SECURITY.md) — do not report vulnerabilities in public issues.
- [Product overview](docs/PRODUCT_OVERVIEW.md) and [known limitations](docs/KNOWN_LIMITATIONS.md) — scope and non-claims.

## Development setup

Requirements: Node.js `>=20.9` (CI uses Node 22), npm, and no account or cloud service for the local demo.

```bash
npm ci
npm run dev
```

The web app and API run at `http://localhost:3000`.

No environment variables are required for the local demo. For optional overrides, use the annotated [`.env.example`](.env.example): copy values into `apps/web/.env.local` (Next.js loads env files from the web workspace) or export them in your shell. Never commit `.env`, `.env.local`, `.env.*` or `.dev.vars`. Workflow secrets are documented in `.github/SECRETS.md`.

## Verification checklist

Run before opening a pull request:

```bash
npm run typecheck
npm run test:all
npm run lint
npm run build
node scripts/build-github-pages.mjs   # required when docs change
```

Additional evidence for specific changes:

- Enterprise API changes: build, start the production server with a fresh SQLite database and test secrets, then run the HTTP smoke script as described in [project/FINAL_REPORT.md](project/FINAL_REPORT.md).
- Console changes: run `scripts/enterprise-ui-smoke.mjs` with Playwright-core/Chromium as described in the same section.
- Performance-sensitive changes: `npm run bench:core`, `npm run bench:enterprise` and optionally `npm run bench:browser`.
- Deployment changes: `npm run cloudflare:audit` dry-run (never apply zone changes without approval) and `npm run verify:openshift` where `kubectl` is available.

CI runs typecheck, all workspace tests, lint, production build and the Pages documentation validation. HTTP/UI smoke and benchmarks are local scripts and are not run in CI in this release.

## Frontend and backend boundaries

- Do not import `apps/web/src/lib/server/**`, `enterprise/src/**` or Node-only modules from client components (`'use client'`).
- Page components that need runtime configuration should be Server Components and pass only non-secret values (booleans/labels/public URLs) to client components.
- Browser code must not hold API keys or call third-party eIDAS/TON endpoints directly; use same-origin API routes.
- Holder private keys, vaults, witness values and presentations stay in browser memory. Never log, persist or send unencrypted witness data. Only the experimental encrypted-envelope path may transmit encrypted input to the server.
- API route handlers are the only HTTP entry points; validate input, enforce body caps, rate limits and auth/quotas through the existing wrappers (`lib/server/http.ts`, `lib/server/enterprise-http.ts`).
- Do not import from or extend the quarantined legacy `crosschain-hub/`, `helm/` or `terraform/` trees.

## Adding or changing integrations

Follow the rules and checklist in [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md). In summary:

1. Decide direction (inbound/outbound/read-only) and status (`implemented`, `experimental`, `planned`).
2. Put external network adapters in server-only code; enforce timeouts, response-size caps, HTTPS where credentials are involved and fail-closed behavior when unconfigured.
3. Add or reuse optional API-key/OIDC auth and rate limiting; never expose secrets via `/standards` or client bundles.
4. Add offline/mocked tests and the unconfigured path; add HTTP smoke coverage. Live external verification must be labelled as not run in this environment.
5. Update `.env.example`, `docs/INTEGRATIONS.md`, relevant deployment docs and `docs/FEATURE_IMPLEMENTATION_MATRIX.md` with honest evidence.

Do not label the product as audited, certified, post-quantum safe or production-ready. Compliance reporting is a self-assessment with explicit gaps, not a certification or legal opinion.

## Documentation changes

- Source Markdown lives in `docs/`. Register every new document in `apps/web/src/content/docs.ts`.
- Update the README document count/index when adding or renaming documents.
- The GitHub Pages build validates that registry entries and `docs/*.md` files match and that the site builds; a mismatch fails the build.
- Within docs pages, use links to other `docs/*.md` files by filename; the Pages builder rewrites them to hosted pages. Do not link to repository-root `.md` files from inside `docs/` expecting a hosted page.
- Keep status labels consistent with [Feature implementation matrix](docs/FEATURE_IMPLEMENTATION_MATRIX.md) and [Integrations overview](docs/INTEGRATIONS.md).

## Pull requests

- Use the pull request template; keep changes focused and explain risk/rollback.
- Follow existing style: concise TypeScript, strict types, Zod validation in route handlers, parameterised SQL, no new comments unless they explain non-obvious invariants.
- Commit messages should be concise and scoped, for example `feat(enterprise): ...`, `fix(api): ...`, `docs: ...`.
- CODEOWNERS currently maps `*` to `@rivic-q`; see `.github/CODEOWNERS`.
- Repository-side settings that an owner must configure (branch protection, environments, Pages source, security features) are listed in `.github/GITHUB_SETUP.md`.

## Licensing

- Platform code (`apps/`, `packages/`, root configuration) is MIT; see `LICENSE`.
- `enterprise/` is source-available under its own evaluation licence; see `enterprise/LICENSE` and `LICENSE-NOTICE`. Do not copy enterprise code into MIT-licensed areas.
- The legacy `crosschain-hub/` prototype is proprietary and unsupported; do not reuse its code.

By contributing, you confirm you have the right to submit the contribution under the applicable licence for the area you modify.
