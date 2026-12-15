import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface BenchmarkCaseResult {
  id: string;
  name: string;
  category: string;
  unit?: string;
  notes?: string;
  iterations: number;
  warmup?: number;
  minMs?: number;
  medianMs: number;
  meanMs: number;
  p95Ms: number;
  p99Ms?: number;
  maxMs?: number;
  opsPerSec: number;
}

export interface BenchmarkReport {
  schema: string;
  generatedAt: string;
  environment: {
    node?: string;
    platform?: string;
    arch?: string;
    cpuModel?: string;
    cpuCount?: number;
    totalMemoryBytes?: number;
    gitCommit?: string;
    packageCoreVersion?: string;
    userAgent?: string;
    hardwareConcurrency?: number;
    deviceMemoryGb?: number | null;
  };
  methodology: Record<string, unknown>;
  limitations: string[];
  cases: BenchmarkCaseResult[];
}

function readReport(filename: string): BenchmarkReport | null {
  const candidates = [
    path.join(process.cwd(), 'benchmarks', 'reports', filename),
    path.join(process.cwd(), '..', '..', 'benchmarks', 'reports', filename),
  ];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(readFileSync(/* turbopackIgnore: true */ candidate, 'utf8')) as BenchmarkReport;
      if (parsed && Array.isArray(parsed.cases)) return parsed;
    } catch {
      // Try next candidate; report may not have been generated yet.
    }
  }
  return null;
}
export function readCoreBenchmarkReport(): BenchmarkReport | null {
  return readReport('latest.json');
}

export function readBrowserBenchmarkReport(): BenchmarkReport | null {
  return readReport('browser-latest.json');
}
