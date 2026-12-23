# RivicQ Protocol benchmark report

Generated: 2026-12-22T12:06:16.741Z
Commit: `3b0eb067450ed7b8d6d5948171b18b7963d531f8`
Runtime: Node v26.7.0 · darwin/arm64 · Apple M1 (8 logical CPUs)
Method: 15 warm-up runs and 100 measured sequential runs per case using `process.hrtime.bigint()`; timings include only the measured case body.

| Case | Category | Median ms | p95 ms | p99 ms | Mean ms | Ops/s | Iterations |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Schnorr proof generation | Proof systems | 0.4147 | 0.5230 | 0.6503 | 0.4287 | 2332.53 | 100 |
| Schnorr proof verification | Proof systems | 3.1336 | 4.7288 | 5.7109 | 3.4024 | 293.91 | 100 |
| Poseidon hash (2 inputs) | Commitments & trees | 0.1483 | 0.3293 | 0.5813 | 0.1773 | 5640.57 | 100 |
| Pedersen commitment creation | Commitments & trees | 2.4427 | 3.8447 | 4.3788 | 2.6869 | 372.18 | 100 |
| Pedersen commitment verification | Commitments & trees | 2.4444 | 4.5411 | 5.4636 | 2.7913 | 358.26 | 100 |
| Poseidon Merkle build (64 leaves) | Commitments & trees | 9.9851 | 17.4191 | 20.3943 | 11.1756 | 89.48 | 100 |
| Poseidon Merkle inclusion verify | Commitments & trees | 0.8540 | 0.9739 | 1.1093 | 0.8761 | 1141.43 | 100 |
| CDS94 range proof generation (8-bit) | Proof systems | 83.6765 | 103.4028 | 155.2635 | 88.4356 | 11.31 | 100 |
| CDS94 range proof verification (8-bit) | Proof systems | 83.3166 | 83.9037 | 84.7270 | 83.4124 | 11.99 | 100 |
| Demo credential issuance (3 claims) | Credentials | 1.9029 | 2.1223 | 2.2266 | 1.9364 | 516.43 | 100 |
| Selective credential presentation | Credentials | 0.5663 | 0.6216 | 0.6457 | 0.5767 | 1734.04 | 100 |
| Selective credential verification | Credentials | 5.0854 | 5.3062 | 5.4454 | 5.1076 | 195.79 | 100 |
| Privacy Passport L2 issuance | Privacy Passport | 6.7479 | 7.0396 | 7.0766 | 6.7925 | 147.22 | 100 |
| Privacy Passport L2 presentation | Privacy Passport | 83.5456 | 84.2373 | 85.0783 | 83.6376 | 11.96 | 100 |
| Privacy Passport L2 verification | Privacy Passport | 88.6144 | 89.0867 | 89.7215 | 88.6796 | 11.28 | 100 |
| ECIES P-256 encrypt | Confidential payloads | 0.2490 | 0.2914 | 0.3178 | 0.2562 | 3903.77 | 100 |
| ECIES P-256 decrypt | Confidential payloads | 0.2456 | 0.2822 | 0.3144 | 0.2517 | 3973.76 | 100 |

## Interpretation limits

- Single-machine microbenchmarks; treat numbers as development evidence, not a capacity or SLA guarantee.
- The Node runner bundles core source with esbuild. Browser timings are measured separately in a real browser via benchmarks/browser-run.mjs.
- Warm-up and sample counts are configurable; small sample sizes produce wide confidence intervals, so no confidence interval is asserted here.
- No external service, network, storage, database, Redis or audit condition is included.
- Cryptographic correctness is covered by tests, not inferred from benchmark success.

> Microbenchmarks describe a single local runtime and do not measure network latency, Redis rate limiting, browser UI rendering, adversary conditions or production throughput.
