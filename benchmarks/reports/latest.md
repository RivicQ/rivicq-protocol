# RivicQ Protocol benchmark report

Generated: 2026-12-15T15:40:22.640Z
Commit: `bdf69da539f482e10f1ee98c13db4394be7a844e`
Runtime: Node v26.7.0 · darwin/arm64 · Apple M1 (8 logical CPUs)
Method: 15 warm-up runs and 100 measured sequential runs per case using `process.hrtime.bigint()`; timings include only the measured case body.

| Case | Category | Median ms | p95 ms | p99 ms | Mean ms | Ops/s | Iterations |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Schnorr proof generation | Proof systems | 0.3913 | 0.4538 | 0.6318 | 0.4068 | 2458.38 | 100 |
| Schnorr proof verification | Proof systems | 2.3719 | 2.5837 | 2.7306 | 2.4077 | 415.33 | 100 |
| Poseidon hash (2 inputs) | Commitments & trees | 0.1390 | 0.1571 | 0.2102 | 0.1425 | 7016.29 | 100 |
| Pedersen commitment creation | Commitments & trees | 2.2437 | 2.4296 | 2.4976 | 2.2696 | 440.60 | 100 |
| Pedersen commitment verification | Commitments & trees | 2.2679 | 2.4320 | 2.5213 | 2.3000 | 434.78 | 100 |
| Poseidon Merkle build (64 leaves) | Commitments & trees | 8.8105 | 9.0059 | 9.0532 | 8.8153 | 113.44 | 100 |
| Poseidon Merkle inclusion verify | Commitments & trees | 0.8132 | 0.9282 | 0.9703 | 0.8337 | 1199.48 | 100 |
| CDS94 range proof generation (8-bit) | Proof systems | 83.1949 | 86.7028 | 92.6718 | 83.8472 | 11.93 | 100 |
| CDS94 range proof verification (8-bit) | Proof systems | 83.1744 | 84.6171 | 85.6082 | 83.4094 | 11.99 | 100 |
| Demo credential issuance (3 claims) | Credentials | 1.8868 | 2.1082 | 2.2733 | 1.9218 | 520.36 | 100 |
| Selective credential presentation | Credentials | 0.5707 | 0.6345 | 0.8057 | 0.5857 | 1707.30 | 100 |
| Selective credential verification | Credentials | 5.0529 | 5.3720 | 5.4880 | 5.0862 | 196.61 | 100 |
| Privacy Passport L2 issuance | Privacy Passport | 6.7415 | 7.0879 | 7.1360 | 6.7863 | 147.36 | 100 |
| Privacy Passport L2 presentation | Privacy Passport | 83.4388 | 84.8555 | 85.7954 | 83.5850 | 11.96 | 100 |
| Privacy Passport L2 verification | Privacy Passport | 88.6225 | 89.2072 | 89.8947 | 88.6954 | 11.27 | 100 |
| ECIES P-256 encrypt | Confidential payloads | 0.2422 | 0.2890 | 0.3320 | 0.2546 | 3927.82 | 100 |
| ECIES P-256 decrypt | Confidential payloads | 0.2511 | 0.2958 | 0.3224 | 0.2553 | 3917.44 | 100 |

## Interpretation limits

- Single-machine microbenchmarks; treat numbers as development evidence, not a capacity or SLA guarantee.
- The Node runner bundles core source with esbuild. Browser timings are measured separately in a real browser via benchmarks/browser-run.mjs.
- Warm-up and sample counts are configurable; small sample sizes produce wide confidence intervals, so no confidence interval is asserted here.
- No external service, network, storage, database, Redis or audit condition is included.
- Cryptographic correctness is covered by tests, not inferred from benchmark success.

> Microbenchmarks describe a single local runtime and do not measure network latency, Redis rate limiting, browser UI rendering, adversary conditions or production throughput.
