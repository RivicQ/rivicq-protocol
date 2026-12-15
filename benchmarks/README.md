# RivicQ Protocol benchmarks

This directory contains reproducible microbenchmarks for the protocol core and a real-browser runner. Reports are evidence of a single local run, not capacity planning or an external performance attestation.

## Core microbenchmarks (Node)

```bash
npm run bench:core
# or tune sample counts
node benchmarks/run.mjs --iterations=50 --warmup=10
```

- Engine: TypeScript source from `packages/core/src`, bundled with esbuild; runtime dependencies remain external.
- Timer: `process.hrtime.bigint()` around each measured operation, after warm-up.
- Outputs: `benchmarks/reports/latest.json` and `benchmarks/reports/latest.md`.
- The committed report records its git commit, Node version, platform, CPU model and sample counts. Re-run on your own machine before citing timings.

## Browser benchmarks (real headless Chrome)

```bash
npm run build
npm run bench:browser
```

The runner starts the production Next.js server on a local port, launches headless Chrome through the DevTools Protocol, opens `/benchmarks`, triggers the same in-browser workflow button a user clicks, collects real browser timings exposed by the page, and writes `benchmarks/reports/browser-latest.json` and `.md`.

Requirements: Google Chrome installed at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on macOS or available on `PATH` as `google-chrome`/`chromium`, and a completed production build. Set `RIVICQ_CHROME_PATH` to override the binary or `RIVICQ_BROWSER_PORT` to change the local port.

## Limitations

- Results cover a single local environment and include no network, Redis, database, storage or UI rendering latency unless explicitly stated.
- Browser timings are client-side core operations inside a real Chromium page; they are not a Web Vitals or Lighthouse substitute.
- Benchmark success is not a correctness test. Run `npm run test:all` and adversarial tests for correctness.
