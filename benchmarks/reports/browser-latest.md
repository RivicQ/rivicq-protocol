# RivicQ Protocol — browser benchmark report

Generated: 2026-12-22T12:06:27.802Z
Git commit: 3b0eb067450ed7b8d6d5948171b18b7963d531f8
Headless Chrome: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36
Host CPU: Apple M1 (8 logical CPUs)
Node: v26.7.0 on darwin/arm64
Method: 10 measured iterations + 2 warm-up per case in a production build via CDP.

| Case | Median ms | p95 ms | Mean ms | Ops/s | n |
| --- | ---: | ---: | ---: | ---: | ---: |
| Schnorr proof generation (`knowledge.prove`) | 0.200 | 0.200 | 0.170 | 5882.4 | 10 |
| Schnorr proof verification (`knowledge.verify`) | 0.700 | 0.900 | 0.750 | 1333.3 | 10 |
| Poseidon hash (2 inputs) (`poseidon.hash`) | 0.100 | 0.100 | 0.060 | 16666.7 | 10 |
| Poseidon Merkle build (64 leaves) (`merkle.build.64`) | 4.900 | 5.300 | 4.900 | 204.1 | 10 |
| Poseidon Merkle inclusion verify (`merkle.verify`) | 0.400 | 0.500 | 0.410 | 2439.0 | 10 |
| CDS94 range proof generation (8-bit) (`range.prove.8`) | 20.400 | 21.200 | 20.400 | 49.0 | 10 |
| CDS94 range proof verification (8-bit) (`range.verify.8`) | 19.000 | 19.900 | 19.100 | 52.4 | 10 |

## Limitations

- Measured in this browser tab while you interact with the page; results vary by device, power state and background load.
- Includes JavaScript execution overhead of this application; not a Web Vitals, rendering or network benchmark.
- Warm-up is short so small iteration counts have high variance. This is runtime evidence, not a capacity guarantee.
- Headless Chrome on this host with synthetic inputs; not a device-fleet, rendering, network or capacity benchmark.
