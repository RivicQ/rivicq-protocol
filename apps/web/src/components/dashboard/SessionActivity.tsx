'use client';

import { useEffect, useState } from 'react';
import { ACTIVITY_EVENT, clearActivity, readActivity, summariseActivity, type ActivityEntry } from '@/lib/client/activity';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatMs } from '@/lib/utils';

export function SessionActivity({ compact = false }: { compact?: boolean }) {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);

  useEffect(() => {
    const refresh = () => setEntries(readActivity());
    refresh();
    window.addEventListener(ACTIVITY_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ACTIVITY_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const summary = summariseActivity(entries);

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        <span className="flex items-center gap-2">
          <Badge variant="demo" dot>Local session</Badge>
          <span className="tabular">{summary.generated} generated</span>
          <span className="tabular">{summary.verified} verified</span>
          {summary.failed > 0 ? <span className="tabular text-danger">{summary.failed} rejected</span> : null}
        </span>
        {entries.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => clearActivity()}>
            Reset
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="demo" dot>Demo telemetry</Badge>
          <span className="text-2xs text-faint">Stored only in this browser · no server analytics</span>
        </div>
        {entries.length > 0 ? (
          <button type="button" onClick={() => clearActivity()} className="text-2xs text-faint hover:text-ink">
            Clear
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-line bg-black/20 px-3 py-2.5">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Artifacts</div>
          <div className="mt-1 text-lg font-semibold tabular text-ink">{summary.generated}</div>
        </div>
        <div className="rounded-lg border border-line bg-black/20 px-3 py-2.5">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Verifications</div>
          <div className="mt-1 text-lg font-semibold tabular text-success">{summary.verified}</div>
        </div>
        <div className="rounded-lg border border-line bg-black/20 px-3 py-2.5">
          <div className="text-2xs uppercase tracking-[0.08em] text-faint">Rejected</div>
          <div className="mt-1 text-lg font-semibold tabular text-danger">{summary.failed}</div>
        </div>
      </div>
      <div className="mt-3 max-h-44 space-y-1.5 overflow-auto pr-1">
        {entries.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-2xs text-faint">
            No activity in this browser yet. Generate a proof in the Studio to populate this panel.
          </p>
        ) : (
          entries.slice(0, 12).map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 rounded-md border border-line/70 bg-white/[0.015] px-2.5 py-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className={entry.outcome === 'success' ? 'h-1.5 w-1.5 rounded-full bg-success' : 'h-1.5 w-1.5 rounded-full bg-danger'} />
                <span className="truncate text-2xs text-muted">
                  {entry.kind} · {entry.algorithm}
                </span>
              </div>
              <span className="shrink-0 text-2xs text-faint tabular">
                {entry.durationMs !== undefined ? formatMs(entry.durationMs) : ''}{' '}
                {new Date(entry.at).toLocaleTimeString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
