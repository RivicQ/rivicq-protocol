# RivicQ Protocol — browser benchmark report

Generated: 2026-12-15T15:40:34.939Z
Git commit: bdf69da539f482e10f1ee98c13db4394be7a844e
Headless Chrome: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36
Host CPU: Apple M1 (8 logical CPUs)
Node: v26.7.0 on darwin/arm64
Method: 10 measured iterations + 2 warm-up per case in a production build via CDP.

| Case | Median ms | p95 ms | Mean ms | Ops/s | n |
| --- | ---: | ---: | ---: | ---: | ---: |
| Schnorr proof generation (`knowledge.prove`) | 0.200 | 0.300 | 0.190 | 5263.2 | 10 |
| Schnorr proof verification (`knowledge.verify`) | 0.700 | 1.000 | 0.780 | 1282.0 | 10 |
| Poseidon hash (2 inputs) (`poseidon.hash`) | 0.100 | 0.200 | 0.080 | 12500.0 | 10 |
| Poseidon Merkle build (64 leaves) (`merkle.build.64`) | 5.000 | 5.500 | 5.060 | 197.6 | 10 |
| Poseidon Merkle inclusion verify (`merkle.verify`) | 0.400 | 0.600 | 0.460 | 2173.9 | 10 |
| CDS94 range proof generation (8-bit) (`range.prove.8`) | 20.000 | 20.500 | 19.960 | 50.1 | 10 |
| CDS94 range proof verification (8-bit) (`range.verify.8`) | 18.900 | 19.700 | 19.080 | 52.4 | 10 |

## Limitations

- Measured in this browser tab while you interact with the page; results vary by device, power state and background load.
- Includes JavaScript execution overhead of this application; not a Web Vitals, rendering or network benchmark.
- Warm-up is short so small iteration counts have high variance. This is runtime evidence, not a capacity guarantee.
- Headless Chrome on this host with synthetic inputs; not a device-fleet, rendering, network or capacity benchmark.
