# Cloudflare edge hardening

The Workers deployment is built with OpenNext (`npm run cf:build`). Edge
security is layered on top of the application's CSP/HSTS/auth/rate-limit code.

## Safe settings (automated)

`scripts/cloudflare-harden.mjs` enforces:

- Full (strict) TLS, minimum TLS 1.2, TLS 1.3
- Always Use HTTPS and Automatic HTTPS Rewrites
- Opportunistic Encryption
- Zone HSTS: 63072000s, include subdomains, preload, nosniff
- Security Level High, Browser Integrity Check
- 0-RTT disabled (avoids replay risk for state-changing requests)

Dry-run (no credentials needed):

```bash
node scripts/cloudflare-harden.mjs
```

Apply:

```bash
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ZONE_ID=... node scripts/cloudflare-harden.mjs --apply
```

Use a scoped token with **Zone Settings: Edit** and **Zone: Read** only. The
script never prints the token.

## WAF and rate limits (dashboard/API)

The script does not create WAF rules because rule IDs and plan entitlements are
account-specific. Apply these in the Cloudflare dashboard or Terraform:

| Rule | Expression | Action |
| --- | --- | --- |
| API rate limit | `starts_with(http.request.uri.path, "/api/v1/")` | 120/min per IP, block 60s |
| eIDAS rate limit | `http.request.uri.path eq "/api/v1/standards/eidas/validate"` | 10/min per IP |
| TON rate limit | `http.request.uri.path eq "/api/v1/web3/ton/account"` | 30/min per IP |
| Demo issuance limit | `http.request.uri.path eq "/api/v1/credentials/issue-demo"` | 10/min per IP |
| API cache bypass | `starts_with(http.request.uri.path, "/api/")` | Bypass cache |
| Static cache | `starts_with(http.request.uri.path, "/_next/static/")` | Cache, immutable |

Also enable:

- Cloudflare OWASP Core Ruleset, paranoia level 1-2, anomaly threshold 20-40.
- Managed rules for known CVEs, with logging before blocking.
- Super Bot Fight Mode for HTML routes; do not challenge machine API clients.
- Cloudflare Access (service tokens) for `staging.protocol.rivicq.com`.
- Logpush to the SIEM; alert on WAF blocks, 401/403/429 spikes and origin 5xx.
- API Shield (Enterprise): OpenAPI schema validation, mTLS and JWT validation.

## Headers

The application emits CSP, HSTS, COOP, CORP, frame denial, nosniff, referrer and
permissions policy headers. The CSP uses `script-src 'self' 'unsafe-inline'`
because Next.js static pages require inline hydration scripts; nonce-based CSP
was tested and rejected because it blocked the prerendered pages. Do not claim
strict nonce CSP.

## Honest limits

- No Cloudflare zone settings, WAF rules, Access policies or Logpush jobs have
  been applied from this repository. They require the account token and zone ID.
- Cloudflare Access is not wired into the application's OIDC/API-key gate; it is
  an additional edge control for staging or administrative paths.
- The Worker rate limiter is per isolate; enforce the authoritative shared limit
  at the edge and/or with `RIVICQ_REDIS_URL` where the runtime supports it.
