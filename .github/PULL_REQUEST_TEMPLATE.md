## Summary

<!-- What does this change and why? Link the issue or document where relevant. -->

## Type of change

- [ ] Frontend / UI change
- [ ] Backend API or domain change
- [ ] Enterprise control-plane change
- [ ] Integration or configuration change
- [ ] Documentation / benchmark / deployment asset
- [ ] Legacy quarantine or cleanup

## Scope and boundaries

- [ ] I checked the frontend/backend boundary in `docs/REPOSITORY_STRUCTURE.md` (no server-only imports in client components; no secret or witness exposure).
- [ ] Secrets, private keys, real witness data and personal data are not included in code, tests, fixtures, logs or screenshots.
- [ ] Any new external integration is recorded in `docs/INTEGRATIONS.md` with its real status label and configuration.
- [ ] Status labels (`implemented`, `experimental`, `planned`, `legacy`) match the code and evidence; no audit, certification, post-quantum or compliance overclaim is introduced.

## Verification

- [ ] `npm run typecheck`
- [ ] `npm run test:all`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `node scripts/build-github-pages.mjs` (if docs changed)
- [ ] HTTP/UI smoke or benchmark run (if API/UI/performance behavior changed; note command and result)
- [ ] Not run (explain why, e.g. Docker/Cloudflare not available here):

## Documentation

- [ ] Relevant doc updated (and registered in `apps/web/src/content/docs.ts` if new)
- [ ] README document count/index updated if a document was added or renamed
- [ ] API reference / feature matrix / enterprise docs updated when behavior or scope changed

## Risk, rollout and rollback

<!-- Affected deployments, migration/data notes, secrets/config changes, environment-protection needs, rollback plan. -->
