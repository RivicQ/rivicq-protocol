#!/usr/bin/env node
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const benchDir = path.join(root, 'benchmarks');
const buildDir = path.join(benchDir, '.build');
const reportsDir = path.join(benchDir, 'reports');

function numberFromArgs(flag, fallback) {
  const arg = process.argv.find((entry) => entry.startsWith(`${flag}=`));
  if (!arg) return fallback;
  const parsed = Number(arg.split('=')[1]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

const iterations = numberFromArgs('--iterations', Number(process.env.RIVICQ_BENCH_ITERATIONS ?? 100));
const warmup = numberFromArgs('--warmup', Number(process.env.RIVICQ_BENCH_WARMUP ?? 15));
const reportPath = path.join(reportsDir, 'latest.json');
const markdownPath = path.join(reportsDir, 'latest.md');

function percentile(sorted, fraction) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index];
}

function round(value, digits = 4) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function measureCase(entry) {
  for (let i = 0; i < warmup; i += 1) await entry.run();
  const samples = [];
  for (let i = 0; i < iterations; i += 1) {
    const started = process.hrtime.bigint();
    await entry.run();
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1_000_000;
    samples.push(elapsedMs);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((sum, sample) => sum + sample, 0) / samples.length;
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    unit: entry.unit,
    notes: entry.notes,
    iterations,
    warmup,
    minMs: round(sorted[0]),
    medianMs: round(percentile(sorted, 0.5)),
    meanMs: round(mean),
    p95Ms: round(percentile(sorted, 0.95)),
    p99Ms: round(percentile(sorted, 0.99)),
    maxMs: round(sorted[sorted.length - 1]),
    opsPerSec: round(1000 / mean, 2),
  };
}

function gitCommit() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function markdownReport(report) {
  const lines = [
    '# RivicQ Protocol benchmark report',
    '',
    `Generated: ${report.generatedAt}`,
    `Commit: \`${report.environment.gitCommit}\``,
    `Runtime: Node ${report.environment.node} · ${report.environment.platform}/${report.environment.arch} · ${report.environment.cpuModel} (${report.environment.cpuCount} logical CPUs)`,
    `Method: ${report.methodology.warmup} warm-up runs and ${report.methodology.iterations} measured sequential runs per case using \`process.hrtime.bigint()\`; timings include only the measured case body.`,
    '',
    '| Case | Category | Median ms | p95 ms | p99 ms | Mean ms | Ops/s | Iterations |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.cases.map(
      (entry) =>
        `| ${entry.name} | ${entry.category} | ${entry.medianMs.toFixed(4)} | ${entry.p95Ms.toFixed(4)} | ${entry.p99Ms.toFixed(4)} | ${entry.meanMs.toFixed(4)} | ${entry.opsPerSec.toFixed(2)} | ${entry.iterations} |`,
    ),
    '',
    '## Interpretation limits',
    '',
    ...report.limitations.map((item) => `- ${item}`),
    '',
    '> Microbenchmarks describe a single local runtime and do not measure network latency, Redis rate limiting, browser UI rendering, adversary conditions or production throughput.',
    '',
  ];
  return lines.join('\n');
}

async function main() {
  await mkdir(buildDir, { recursive: true });
  await mkdir(reportsDir, { recursive: true });
  const outfile = path.join(buildDir, 'cases.mjs');
  await build({
    entryPoints: [path.join(benchDir, 'cases.ts')],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    packages: 'external',
    logLevel: 'warning',
  });
  const moduleUrl = `${pathToFileURL(outfile).href}?t=${Date.now()}`;
  const loaded = await import(moduleUrl);
  const entries = loaded.cases;
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('No benchmark cases were exported.');

  const results = [];
  for (const entry of entries) {
    process.stdout.write(`benchmarking ${entry.id} ... `);
    const result = await measureCase(entry);
    results.push(result);
    process.stdout.write(`${result.medianMs.toFixed(3)} ms median (${result.opsPerSec.toFixed(1)} ops/s)\n`);
  }

  const cpu = os.cpus()[0];
  const report = {
    schema: 'rivicq.benchmark-report.v1',
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      cpuModel: cpu?.model ?? 'unknown',
      cpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      gitCommit: gitCommit(),
      packageCoreVersion: JSON.parse(await readFile(path.join(root, 'packages/core/package.json'), 'utf8')).version,
    },
    methodology: {
      runner: 'benchmarks/run.mjs',
      engine: 'protocol-core TypeScript source bundled with esbuild; runtime dependencies external',
      warmup,
      iterations,
      clock: 'process.hrtime.bigint() per-case wall time',
      order: 'sequential, no parallelism',
      repeats: 1,
    },
    limitations: [
      'Single-machine microbenchmarks; treat numbers as development evidence, not a capacity or SLA guarantee.',
      'The Node runner bundles core source with esbuild. Browser timings are measured separately in a real browser via benchmarks/browser-run.mjs.',
      'Warm-up and sample counts are configurable; small sample sizes produce wide confidence intervals, so no confidence interval is asserted here.',
      'No external service, network, storage, database, Redis or audit condition is included.',
      'Cryptographic correctness is covered by tests, not inferred from benchmark success.',
    ],
    cases: results,
  };

  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  await writeFile(markdownPath, markdownReport(report), 'utf8');
  console.log(`\nWrote ${path.relative(root, reportPath)} and ${path.relative(root, markdownPath)}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
