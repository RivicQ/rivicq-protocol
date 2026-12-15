import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3, Clock3, Cpu, Gauge, ShieldAlert, Terminal } from 'lucide-react';
import { BrowserBenchmarks } from '@/components/benchmarks/BrowserBenchmarks';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader } from '@/components/ui/PageHeader';
import { readBrowserBenchmarkReport, readCoreBenchmarkReport, type BenchmarkReport } from '@/lib/benchmarks';

export const metadata: Metadata = {
  title: 'Benchmarks',
  description:
    'Reproducible RivicQ Protocol core microbenchmark report and interactive real-browser timing harness, with methodology and limitations.',
};

function ReportTable({ report, label }: { report: BenchmarkReport; label: string }) {
  return (
    <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby={`report-${label.replace(/\s+/g, '-').toLowerCase()}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={`report-${label.replace(/\s+/g, '-').toLowerCase()}`} className="text-sm font-semibold text-ink">{label}</h2>
          <p className="mt-0.5 text-2xs text-faint">Generated {new Date(report.generatedAt).toLocaleString()}{report.environment.gitCommit ? ` · commit ${report.environment.gitCommit.slice(0, 10)}` : ''}</p>
        </div>
        <Badge variant="neutral">{report.cases.length} cases</Badge>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Meta label="Node" value={report.environment.node ?? 'n/a'} />
        <Meta label="Platform" value={`${report.environment.platform ?? 'n/a'} / ${report.environment.arch ?? 'n/a'}`} />
        <Meta label="CPU" value={report.environment.cpuModel ?? 'n/a'} />
        <Meta label="Logical CPUs" value={String(report.environment.cpuCount ?? 'n/a')} />
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
            <tr>
              <th className="px-3 py-2.5 font-medium">Case</th>
              <th className="px-3 py-2.5 font-medium">Category</th>
              <th className="px-3 py-2.5 text-right font-medium">Median ms</th>
              <th className="px-3 py-2.5 text-right font-medium">p95 ms</th>
              <th className="px-3 py-2.5 text-right font-medium">p99 ms</th>
              <th className="px-3 py-2.5 text-right font-medium">Mean ms</th>
              <th className="px-3 py-2.5 text-right font-medium">Ops/s</th>
              <th className="px-3 py-2.5 text-right font-medium">n</th>
            </tr>
          </thead>
          <tbody>
            {report.cases.map((entry) => (
              <tr key={entry.id} className="border-t border-line align-top">
                <td className="px-3 py-2.5">
                  <div className="font-medium text-ink">{entry.name}</div>
                  <div className="mt-0.5 text-2xs text-faint">{entry.id}</div>
                </td>
                <td className="px-3 py-2.5 text-muted">{entry.category}</td>
                <td className="px-3 py-2.5 text-right tabular text-ink">{entry.medianMs.toFixed(3)}</td>
                <td className="px-3 py-2.5 text-right tabular text-muted">{entry.p95Ms.toFixed(3)}</td>
                <td className="px-3 py-2.5 text-right tabular text-muted">{entry.p99Ms !== undefined ? entry.p99Ms.toFixed(3) : '—'}</td>
                <td className="px-3 py-2.5 text-right tabular text-muted">{entry.meanMs.toFixed(3)}</td>
                <td className="px-3 py-2.5 text-right tabular text-ink">{entry.opsPerSec.toFixed(1)}</td>
                <td className="px-3 py-2.5 text-right tabular text-faint">{entry.iterations}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-black/20 p-3">
          <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-faint"><Clock3 className="h-3.5 w-3.5" /> Methodology</div>
          <div className="mt-2 space-y-1 text-2xs text-muted">
            {Object.entries(report.methodology).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3">
                <span className="text-faint">{key}</span>
                <span className="mono text-right text-muted">{String(value)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-warning/25 bg-warning/[0.03] p-3">
          <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-warning"><ShieldAlert className="h-3.5 w-3.5" /> Interpretation limits</div>
          <ul className="mt-2 space-y-1 text-2xs leading-relaxed text-muted">
            {report.limitations.map((item) => <li key={item}>— {item}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-black/20 px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">{label}</div>
      <div className="mt-0.5 truncate text-2xs text-ink" title={value}>{value}</div>
    </div>
  );
}

export default function BenchmarksPage() {
  const core = readCoreBenchmarkReport();
  const browser = readBrowserBenchmarkReport();

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8">
      <PageHeader
        kicker={<><Gauge className="h-3.5 w-3.5" /> Benchmarks</>}
        badge={<Badge variant="warning">Local evidence · not capacity guarantee</Badge>}
        title="Measure the proof. Publish the method."
        description="Committed core timings from a reproducible Node runner, plus an interactive harness that measures real proof operations in your own browser. Every number carries its environment, sample count and limitations."
        actions={
          <>
            <Link href="/docs/PROTOCOL_AUDIT" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">Audit scope</Link>
            <a href="https://github.com/RivicQ/rivicq-protocol/tree/main/benchmarks" target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">Benchmark source</a>
          </>
        }
      />

      <div className="mt-6 space-y-4">
        <Callout variant="warning" title="What these numbers are — and are not">
          Microbenchmarks describe single-machine execution of cryptographic primitives with synthetic inputs. They do not
          prove security, do not measure network or production throughput and are not a service-level commitment. No
          benchmark result substitutes for correctness tests or an independent audit.
        </Callout>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 py-3 text-2xs text-muted">
          <Terminal className="h-4 w-4 text-primary-strong" />
          Reproduce: <span className="mono rounded bg-black/20 px-1.5 py-0.5 text-ink">npm run bench:core</span>
          <span className="text-line-strong">·</span>
          <span className="mono rounded bg-black/20 px-1.5 py-0.5 text-ink">node benchmarks/run.mjs --iterations=50 --warmup=10</span>
          <span className="text-line-strong">·</span>
          <span className="mono rounded bg-black/20 px-1.5 py-0.5 text-ink">npm run bench:browser</span>
        </div>

        <BrowserBenchmarks />

        {core ? (
          <ReportTable report={core} label="Committed Node core microbenchmark report" />
        ) : (
          <Callout variant="danger" title="No committed core benchmark report found">
            Run <span className="mono">npm run bench:core</span> to generate <span className="mono">benchmarks/reports/latest.json</span>, then rebuild this page. No metrics are invented as placeholders.
          </Callout>
        )}

        {browser ? (
          <ReportTable report={browser} label="Last automated headless Chrome report" />
        ) : (
          <Callout variant="info" title="No automated browser report committed yet">
            The interactive harness above runs real browser timings on demand. Run <span className="mono">npm run bench:browser</span> after a production build to write <span className="mono">benchmarks/reports/browser-latest.json</span>.
          </Callout>
        )}

        <section className="rounded-xl border border-line bg-surface/50 p-4">
          <div className="flex items-start gap-2.5">
            <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
            <div className="text-2xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">Evidence policy:</span> benchmark files are committed with the commit
              hash and environment that produced them. Re-running on a different machine will change the numbers; that is
              expected. Do not cite a timing without the CPU, runtime and sample count. See{' '}
              <Link href="/docs/PROTOCOL_AUDIT" className="text-primary-strong underline underline-offset-2">protocol audit scope</Link>{' '}
              and <Link href="/docs/KNOWN_LIMITATIONS" className="text-primary-strong underline underline-offset-2">known limitations</Link>.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
