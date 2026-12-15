'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Gauge, Loader2, Play } from 'lucide-react';
import {
  PoseidonMerkleTree,
  createKnowledgeProof,
  createRangeProof,
  generateKeyPair,
  poseidonHex,
  verifyKnowledgeProof,
  verifyMerkleProof,
  verifyRangeProof,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Select } from '@/components/ui/Input';

interface BrowserCase {
  id: string;
  name: string;
  run: () => void;
}

interface BrowserCaseResult {
  id: string;
  name: string;
  iterations: number;
  medianMs: number;
  p95Ms: number;
  meanMs: number;
  opsPerSec: number;
}

interface BrowserReport {
  schema: 'rivicq.browser-benchmark-report.v1';
  generatedAt: string;
  environment: {
    userAgent: string;
    hardwareConcurrency: number;
    deviceMemoryGb: number | null;
    location: string;
  };
  methodology: {
    iterations: number;
    warmup: number;
    clock: 'performance.now() per operation';
    mode: 'interactive user-triggered measurement on this page';
  };
  cases: BrowserCaseResult[];
  limitations: string[];
}

type BrowserWindow = Window & { __rivicqBrowserBenchmarkReport?: BrowserReport };

function percentile(sorted: number[], fraction: number): number {
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index] ?? 0;
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function buildCases(): BrowserCase[] {
  const pair = generateKeyPair();
  const message = 'rivicq-browser-benchmark-v1';
  const proof = createKnowledgeProof(pair.privateKey, message);
  const leaves = Array.from({ length: 64 }, (_, index) => BigInt(index + 1));
  const tree = PoseidonMerkleTree.fromLeaves(leaves);
  const merkleProof = tree.getProof(37);
  const rangeProof = createRangeProof({ value: 173n, bits: 8, context: 'browser-benchmark:range' });
  return [
    {
      id: 'knowledge.prove',
      name: 'Schnorr proof generation',
      run: () => {
        const next = createKnowledgeProof(pair.privateKey, message);
        if (next.algorithm !== proof.algorithm) throw new Error('Unexpected proof.');
      },
    },
    {
      id: 'knowledge.verify',
      name: 'Schnorr proof verification',
      run: () => {
        const result = verifyKnowledgeProof({ publicKey: pair.publicKey, message }, proof);
        if (!result.valid) throw new Error(result.reason ?? 'Proof failed.');
      },
    },
    {
      id: 'poseidon.hash',
      name: 'Poseidon hash (2 inputs)',
      run: () => {
        poseidonHex([1n, 2n]);
      },
    },
    {
      id: 'merkle.build.64',
      name: 'Poseidon Merkle build (64 leaves)',
      run: () => {
        const next = PoseidonMerkleTree.fromLeaves(leaves);
        if (!next.root) throw new Error('Missing root.');
      },
    },
    {
      id: 'merkle.verify',
      name: 'Poseidon Merkle inclusion verify',
      run: () => {
        const result = verifyMerkleProof(merkleProof);
        if (!result.valid) throw new Error(result.reason ?? 'Merkle proof failed.');
      },
    },
    {
      id: 'range.prove.8',
      name: 'CDS94 range proof generation (8-bit)',
      run: () => {
        const next = createRangeProof({ value: 173n, bits: 8, context: 'browser-benchmark:range' });
        if (next.bitProofs.length !== 8) throw new Error('Unexpected proof.');
      },
    },
    {
      id: 'range.verify.8',
      name: 'CDS94 range proof verification (8-bit)',
      run: () => {
        const result = verifyRangeProof(rangeProof, 'browser-benchmark:range');
        if (!result.valid) throw new Error(result.reason ?? 'Range proof failed.');
      },
    },
  ];
}

export function BrowserBenchmarks() {
  const [iterations, setIterations] = useState(10);
  const [status, setStatus] = useState<'idle' | 'running' | 'complete' | 'error'>('idle');
  const [report, setReport] = useState<BrowserReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runBrowserBenchmarks() {
    setStatus('running');
    setError(null);
    setReport(null);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 20));
      const cases = buildCases();
      const warmup = 2;
      const results: BrowserCaseResult[] = [];
      for (const entry of cases) {
        for (let index = 0; index < warmup; index += 1) entry.run();
        const samples: number[] = [];
        for (let index = 0; index < iterations; index += 1) {
          const started = performance.now();
          entry.run();
          samples.push(performance.now() - started);
          if (index % 3 === 2) await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
        const sorted = [...samples].sort((a, b) => a - b);
        const meanMs = samples.reduce((sum, sample) => sum + sample, 0) / samples.length;
        results.push({
          id: entry.id,
          name: entry.name,
          iterations,
          medianMs: round(percentile(sorted, 0.5)),
          p95Ms: round(percentile(sorted, 0.95)),
          meanMs: round(meanMs),
          opsPerSec: round(1000 / meanMs, 2),
        });
      }
      const nav = navigator as Navigator & { deviceMemory?: number };
      const next: BrowserReport = {
        schema: 'rivicq.browser-benchmark-report.v1',
        generatedAt: new Date().toISOString(),
        environment: {
          userAgent: navigator.userAgent,
          hardwareConcurrency: navigator.hardwareConcurrency || 0,
          deviceMemoryGb: nav.deviceMemory ?? null,
          location: window.location.origin,
        },
        methodology: {
          iterations,
          warmup,
          clock: 'performance.now() per operation',
          mode: 'interactive user-triggered measurement on this page',
        },
        cases: results,
        limitations: [
          'Measured in this browser tab while you interact with the page; results vary by device, power state and background load.',
          'Includes JavaScript execution overhead of this application; not a Web Vitals, rendering or network benchmark.',
          'Warm-up is short so small iteration counts have high variance. This is runtime evidence, not a capacity guarantee.',
        ],
      };
      setReport(next);
      (window as BrowserWindow).__rivicqBrowserBenchmarkReport = next;
      setStatus('complete');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Browser benchmark failed.');
      setStatus('error');
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="browser-benchmark-heading" data-benchmark-status={status}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="browser-benchmark-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Gauge className="h-4 w-4 text-primary-strong" /> Run in this browser
          </h2>
          <p className="mt-1 max-w-2xl text-2xs leading-relaxed text-muted">
            Executes real protocol-core proof generation and verification in your browser tab using <span className="mono">performance.now()</span>.
            Nothing is uploaded; results exist only in this page and the developer console object{' '}
            <span className="mono">window.__rivicqBrowserBenchmarkReport</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="benchmark-iterations">Iterations per case</label>
          <Select
            id="benchmark-iterations"
            value={iterations}
            onChange={(event) => setIterations(Number(event.target.value))}
            disabled={status === 'running'}
            className="w-[132px]"
            aria-label="Iterations per case"
          >
            {[5, 10, 20].map((value) => (
              <option key={value} value={value}>{value} iterations</option>
            ))}
          </Select>
          <Button variant="primary" size="sm" onClick={runBrowserBenchmarks} disabled={status === 'running'} data-benchmark-run>
            {status === 'running' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {status === 'running' ? 'Measuring…' : 'Run browser benchmark'}
          </Button>
        </div>
      </div>

      <div className="mt-3" role="status" aria-live="polite">
        {status === 'idle' ? <div className="flex items-center gap-2 text-2xs text-muted"><AlertTriangle className="h-3.5 w-3.5 text-faint" /> No measurements yet. Run to record timings on this device.</div> : null}
        {status === 'running' ? <div className="flex items-center gap-2 text-2xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Measuring proof operations in this tab…</div> : null}
        {status === 'complete' ? <div className="flex items-center gap-2 text-2xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Completed {report?.cases.length ?? 0} cases with {iterations} measured iterations each.</div> : null}
        {status === 'error' ? <div className="flex items-center gap-2 text-2xs text-danger"><AlertTriangle className="h-3.5 w-3.5" /> {error}</div> : null}
      </div>

      {report ? (
        <div className="mt-4 space-y-3" data-benchmark-results>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="px-3 py-2 font-medium">Case</th>
                  <th className="px-3 py-2 text-right font-medium">Median ms</th>
                  <th className="px-3 py-2 text-right font-medium">p95 ms</th>
                  <th className="px-3 py-2 text-right font-medium">Ops/s</th>
                  <th className="px-3 py-2 text-right font-medium">Iterations</th>
                </tr>
              </thead>
              <tbody>
                {report.cases.map((entry) => (
                  <tr key={entry.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium text-ink">{entry.name}</td>
                    <td className="px-3 py-2 text-right tabular text-muted">{entry.medianMs.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right tabular text-muted">{entry.p95Ms.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right tabular text-ink">{entry.opsPerSec.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right tabular text-faint">{entry.iterations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-2xs text-faint">
            <Badge variant="demo">Browser result</Badge>
            <span>{report.generatedAt}</span>
            <span>·</span>
            <span>{report.environment.hardwareConcurrency} logical CPUs</span>
            <span>·</span>
            <span>2 warm-up runs per case</span>
          </div>
          <Callout variant="info" title="How to read this">
            These are live client-side timings from your browser, not the committed report on this page. Device load, power
            state and sample count change them. A fast timing is not a security or correctness result.
          </Callout>
        </div>
      ) : null}
    </section>
  );
}
