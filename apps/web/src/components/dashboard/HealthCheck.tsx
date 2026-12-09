'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchJson } from '@/lib/client/http';
import { StatusDot } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

interface Health {
  status: string;
  version: string;
  uptimeSeconds: number;
  environment: string;
  checks: Record<string, string>;
}

export function HealthCheck() {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [health, setHealth] = useState<Health | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const result = await fetchJson<Health>('/api/v1/health');
      if (!result.ok) throw new Error(`Health check returned ${result.status}`);
      setHealth(result.body);
      setLatency(result.durationMs);
      setState('ok');
      setError(null);
    } catch (cause) {
      setState('error');
      setError(cause instanceof Error ? cause.message : 'Health check failed');
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <div className="rounded-xl border border-line bg-surface/80 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-ink">
          <StatusDot status={state === 'ok' ? 'ok' : state === 'error' ? 'error' : 'idle'} />
          {state === 'ok' ? 'Verification API operational' : state === 'error' ? 'API unreachable' : 'Checking API…'}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line text-faint hover:border-primary/40 hover:text-ink"
          aria-label="Refresh health check"
        >
          <RefreshCw className={cn('h-3 w-3', state === 'loading' && 'animate-spin')} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-line/70 bg-black/20 px-2 py-2">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Version</div>
          <div className="mt-0.5 text-xs font-semibold text-ink">{health?.version ?? '—'}</div>
        </div>
        <div className="rounded-lg border border-line/70 bg-black/20 px-2 py-2">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Latency</div>
          <div className="mt-0.5 text-xs font-semibold text-ink tabular">{latency === null ? '—' : `${latency.toFixed(0)} ms`}</div>
        </div>
        <div className="rounded-lg border border-line/70 bg-black/20 px-2 py-2">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Env</div>
          <div className="mt-0.5 text-xs font-semibold text-ink">{health?.environment ?? '—'}</div>
        </div>
      </div>
      {error ? <p className="mt-2 text-2xs text-danger">{error}</p> : null}
      <p className="mt-2 text-2xs leading-relaxed text-faint">
        Live process check. No usage, customer, or benchmark metrics are shown because none are collected.
      </p>
    </div>
  );
}
