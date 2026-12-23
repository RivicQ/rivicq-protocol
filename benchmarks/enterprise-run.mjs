#!/usr/bin/env node
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const benchDir = path.join(root, 'benchmarks');
const buildDir = path.join(benchDir, '.build');
const reportsDir = path.join(benchDir, 'reports');

function numberFromArgs(flag, fallback, envName) {
  const arg = process.argv.find((entry) => entry.startsWith(`${flag}=`));
  const raw = arg ? arg.split('=')[1] : process.env[envName];
  if (raw === undefined) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

const iterations = numberFromArgs('--iterations', 50, 'RIVICQ_BENCH_ITERATIONS');
const warmup = numberFromArgs('--warmup', 10, 'RIVICQ_BENCH_WARMUP');
const trials = numberFromArgs('--trials', 20, 'RIVICQ_ENTERPRISE_BENCH_TRIALS');
const concurrency = numberFromArgs('--concurrency', 8, 'RIVICQ_ENTERPRISE_BENCH_CONCURRENCY');
const reportPath = path.join(reportsDir, 'enterprise-latest.json');
const markdownPath = path.join(reportsDir, 'enterprise-latest.md');
const dbPath = path.join(buildDir, 'enterprise-bench.db');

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

function gitCommit() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function measureCase(entry) {
  for (let i = 0; i < entry.warmup; i += 1) {
    if (entry.prepare) await entry.prepare();
    await entry.run();
  }
  const samples = [];
  for (let i = 0; i < entry.iterations; i += 1) {
    if (entry.prepare) await entry.prepare();
    const started = process.hrtime.bigint();
    await entry.run();
    samples.push(Number(process.hrtime.bigint() - started) / 1_000_000);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((sum, sample) => sum + sample, 0) / samples.length;
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    unit: entry.unit,
    notes: entry.notes,
    iterations: entry.iterations,
    warmup: entry.warmup,
    preparedOutsideTimer: Boolean(entry.prepare),
    minMs: round(sorted[0]),
    medianMs: round(percentile(sorted, 0.5)),
    meanMs: round(mean),
    p95Ms: round(percentile(sorted, 0.95)),
    p99Ms: round(percentile(sorted, 0.99)),
    maxMs: round(sorted[sorted.length - 1]),
    opsPerSec: round(1000 / mean, 2),
  };
}

function markdownReport(report) {
  const lines = [
    '# RivicQ Enterprise service benchmark report',
    '',
    `Generated: ${report.generatedAt}`,
    `Commit: \`${report.environment.gitCommit}\``,
    `Runtime: Node ${report.environment.node} · ${report.environment.platform}/${report.environment.arch} · ${report.environment.cpuModel} (${report.environment.cpuCount} logical CPUs) · SQLite ${report.environment.sqliteVersion}`,
    `Database: local SQLite file in WAL mode (fresh database per run; file removed afterwards: ${report.database.removedAfterRun})`,
    `Method: ${report.methodology.warmup} warm-up and ${report.methodology.iterations} measured sequential runs per case unless overridden per case; \`process.hrtime.bigint()\` around the case body. Preparation such as challenge issuance and holder presentation construction is outside the timer for verification cases.`,
    '',
    '| Case | Category | Median ms | p95 ms | p99 ms | Mean ms | Ops/s | Iterations |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.cases.map(
      (entry) =>
        `| ${entry.name} | ${entry.category} | ${entry.medianMs.toFixed(4)} | ${entry.p95Ms.toFixed(4)} | ${entry.p99Ms.toFixed(4)} | ${entry.meanMs.toFixed(4)} | ${entry.opsPerSec.toFixed(2)} | ${entry.iterations} |`,
    ),
    '',
    '## Concurrency and replay evidence',
    '',
    ...(report.concurrency.length === 0
      ? ['No concurrency trials were run.']
      : report.concurrency.flatMap((entry) => [
          `**${entry.name}**`,
          '',
          `- Trials: ${entry.trials} · concurrent attempts per trial: ${entry.concurrency} · services sharing the database: ${report.setup.sqliteReplicas}`,
          `- Exactly one accepted winner in every trial: **${entry.allTrialsExactlyOneWinner ? 'yes' : 'no'}** (${entry.winnersTotal}/${entry.expectedWinnersTotal} winners; ${entry.rejectedConsumedTotal} rejections with \`CHALLENGE_CONSUMED\`; ${entry.unexpectedOutcomes} unexpected outcomes)`,
          `- Trial wall time: min ${entry.wallMs.min} ms · median ${entry.wallMs.median} ms · mean ${entry.wallMs.mean} ms · p95 ${entry.wallMs.p95} ms · max ${entry.wallMs.max} ms`,
          `- Derived upper bound for this race shape: ${entry.theoreticalRpsUpperBound} trials/s (${entry.concurrency} attempts each) — not a server throughput claim`,
          '',
        ])),
    '## Setup',
    '',
    `- Status-list size: ${report.setup.statusListBits} bits; quotas: high development overrides (not plan limits).`,
    `- Verification iterations: ${report.setup.verificationIterations}; concurrency trials: ${report.setup.concurrencyTrials}; workers: ${report.setup.concurrencyWorkers}.`,
    '- Enterprise configuration: PBKDF2 310,000 iterations for passwords; AES-256-GCM sealed issuer keys; audit write per mutation.',
    '',
    '## Interpretation limits',
    '',
    ...report.limitations.map((item) => `- ${item}`),
    '',
    '> This measures in-process service calls against local SQLite on one machine. It excludes HTTP parsing, TLS, network latency, Redis/shared rate limiting, browser UI, D1/Workers behavior and production load. A successful benchmark is not a correctness proof; use tests and smoke checks for correctness.',
    '',
  ];
  return lines.join('\n');
}

async function main() {
  await mkdir(buildDir, { recursive: true });
  await mkdir(reportsDir, { recursive: true });
  await rm(dbPath, { force: true });
  await rm(`${dbPath}-wal`, { force: true });
  await rm(`${dbPath}-shm`, { force: true });

  const outfile = path.join(buildDir, 'enterprise-cases.mjs');
  await build({
    entryPoints: [path.join(benchDir, 'enterprise-cases.ts')],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    logLevel: 'warning',
  });

  const loaded = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
  const context = await loaded.createEnterpriseBenchmark({
    dbPath,
    iterations,
    warmup,
    concurrencyTrials: trials,
    concurrencyWorkers: concurrency,
  });

  let reportWritten = false;
  try {
    const results = [];
    for (const entry of context.cases) {
      process.stdout.write(`benchmarking ${entry.id} (${entry.iterations} iterations) ... `);
      const result = await measureCase(entry);
      results.push(result);
      process.stdout.write(`${result.medianMs.toFixed(3)} ms median (${result.opsPerSec.toFixed(1)} ops/s)\n`);
    }

    for (const entry of context.concurrency) {
      console.log(`concurrency ${entry.name}: winners ${entry.winnersTotal}/${entry.expectedWinnersTotal}, unexpected ${entry.unexpectedOutcomes}`);
      if (!entry.allTrialsExactlyOneWinner || entry.unexpectedOutcomes > 0) {
        throw new Error(`Concurrency invariant failed: ${entry.name}`);
      }
    }

    const cpu = os.cpus()[0];
    const report = {
      schema: 'rivicq.enterprise-benchmark-report.v1',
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
        enterpriseVersion: JSON.parse(await readFile(path.join(root, 'enterprise/package.json'), 'utf8')).version,
        sqliteVersion: process.versions.sqlite ?? 'unknown',
      },
      database: { engine: 'node:sqlite', path: 'benchmarks/.build/enterprise-bench.db', removedAfterRun: true },
      methodology: {
        runner: 'benchmarks/enterprise-run.mjs',
        engine: 'enterprise TypeScript source and protocol-core source bundled with esbuild; Node built-ins external',
        warmup,
        iterations,
        clock: 'process.hrtime.bigint() per-case wall time',
        order: 'sequential cases; verification preparation outside timer; concurrency trials run after sequential cases',
        repeats: 1,
        concurrencyWorkers: concurrency,
        concurrencyTrials: trials,
      },
      setup: context.setup,
      limitations: [
        'Single-machine local SQLite benchmark; treat numbers as development evidence, not a capacity, SLA or production throughput guarantee.',
        'Timings cover in-process EnterpriseService calls, not HTTP routing, middleware, TLS, cookies/CSRF handling, network latency or CDN/edge behavior.',
        'SQLite writes are local disk writes. Cloudflare D1 and multi-replica hosted databases are not measured here.',
        'No Redis/shared rate limiter is involved; rate-limit overhead is outside these timings.',
        'The concurrency trial verifies the single-use challenge invariant under parallel calls across two service instances sharing one SQLite file; it is not a load test.',
        'Quotas are raised to development values so the benchmark is not throttled; production plan quotas apply separately.',
        'Cryptographic correctness and security properties are covered by tests and smoke checks, not inferred from benchmark success.',
      ],
      cases: results,
      concurrency: context.concurrency,
    };

    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    await writeFile(markdownPath, markdownReport(report), 'utf8');
    reportWritten = true;
    console.log(`\nWrote ${path.relative(root, reportPath)} and ${path.relative(root, markdownPath)}`);
  } finally {
    await context.close();
    await rm(dbPath, { force: true });
    await rm(`${dbPath}-wal`, { force: true });
    await rm(`${dbPath}-shm`, { force: true });
    if (!reportWritten) console.error('Benchmark did not complete; no report written.');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
