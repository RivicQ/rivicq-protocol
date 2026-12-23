# RivicQ Enterprise service benchmark report

Generated: 2026-12-22T12:05:08.563Z
Commit: `3b0eb067450ed7b8d6d5948171b18b7963d531f8`
Runtime: Node v26.7.0 · darwin/arm64 · Apple M1 (8 logical CPUs) · SQLite 3.53.4
Database: local SQLite file in WAL mode (fresh database per run; file removed afterwards: true)
Method: 10 warm-up and 50 measured sequential runs per case unless overridden per case; `process.hrtime.bigint()` around the case body. Preparation such as challenge issuance and holder presentation construction is outside the timer for verification cases.

| Case | Category | Median ms | p95 ms | p99 ms | Mean ms | Ops/s | Iterations |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Owner signup (PBKDF2 310k + organisation + session + audit) | Enterprise service | 388.7361 | 393.1542 | 397.9815 | 389.5162 | 2.57 | 20 |
| Issuer registration (key generation + sealed storage + status list) | Enterprise service | 0.8726 | 1.1865 | 1.2032 | 0.9032 | 1107.21 | 30 |
| Credential issuance (unseal issuer key + ECDSA + Merkleized attributes + audit) | Enterprise service | 2.8337 | 3.3318 | 4.5092 | 2.9067 | 344.03 | 50 |
| Challenge creation (nonce hash + quota + audit) | Enterprise service | 0.2089 | 0.2868 | 0.6481 | 0.2256 | 4433.17 | 50 |
| Verification accepted (challenge consume + trust policy + audit) | Enterprise service | 5.3025 | 5.9289 | 11.9900 | 5.4824 | 182.40 | 50 |
| Replay rejected (consumed single-use challenge + audit) | Enterprise service | 0.2310 | 0.3682 | 0.3701 | 0.2518 | 3971.67 | 50 |
| Status-list token signing (read bits + canonical payload + secp256k1 detached signature) | Enterprise service | 0.4596 | 0.5980 | 1.0092 | 0.4845 | 2063.80 | 50 |
| Audit query (latest 100 organisation events) | Enterprise service | 0.2423 | 0.2970 | 0.7217 | 0.2567 | 3896.29 | 50 |

## Concurrency and replay evidence

**single-challenge race · 8 concurrent attempts across 2 services sharing SQLite**

- Trials: 20 · concurrent attempts per trial: 8 · services sharing the database: 2
- Exactly one accepted winner in every trial: **yes** (20/20 winners; 140 rejections with `CHALLENGE_CONSUMED`; 0 unexpected outcomes)
- Trial wall time: min 7.188 ms · median 7.925 ms · mean 8.077 ms · p95 8.985 ms · max 10.513 ms
- Derived upper bound for this race shape: 990.4 trials/s (8 attempts each) — not a server throughput claim

## Setup

- Status-list size: 16384 bits; quotas: high development overrides (not plan limits).
- Verification iterations: 50; concurrency trials: 20; workers: 8.
- Enterprise configuration: PBKDF2 310,000 iterations for passwords; AES-256-GCM sealed issuer keys; audit write per mutation.

## Interpretation limits

- Single-machine local SQLite benchmark; treat numbers as development evidence, not a capacity, SLA or production throughput guarantee.
- Timings cover in-process EnterpriseService calls, not HTTP routing, middleware, TLS, cookies/CSRF handling, network latency or CDN/edge behavior.
- SQLite writes are local disk writes. Cloudflare D1 and multi-replica hosted databases are not measured here.
- No Redis/shared rate limiter is involved; rate-limit overhead is outside these timings.
- The concurrency trial verifies the single-use challenge invariant under parallel calls across two service instances sharing one SQLite file; it is not a load test.
- Quotas are raised to development values so the benchmark is not throttled; production plan quotas apply separately.
- Cryptographic correctness and security properties are covered by tests and smoke checks, not inferred from benchmark success.

> This measures in-process service calls against local SQLite on one machine. It excludes HTTP parsing, TLS, network latency, Redis/shared rate limiting, browser UI, D1/Workers behavior and production load. A successful benchmark is not a correctness proof; use tests and smoke checks for correctness.
