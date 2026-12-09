'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Braces, Copy, Loader2, Play, RefreshCw, Terminal } from 'lucide-react';
import { apiEndpoints, type ApiEndpoint } from '@/content/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Textarea } from '@/components/ui/Input';
import { recordActivity } from '@/lib/client/activity';
import { buildSampleBody } from '@/lib/client/api-samples';

interface ResultState {
  status: number;
  ok: boolean;
  durationMs: number;
  requestId: string | null;
  body: unknown;
}

const verificationEndpoints = new Set(['verify-knowledge', 'verify-range', 'verify-commitment', 'merkle-verify', 'credentials-verify']);

export function ApiPlayground() {
  const [endpointId, setEndpointId] = useState(apiEndpoints[0]!.id);
  const [body, setBody] = useState('');
  const [result, setResult] = useState<ResultState | null>(null);
  const [busy, setBusy] = useState<'sample' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const endpoint = useMemo(() => apiEndpoints.find((entry) => entry.id === endpointId)!, [endpointId]);

  function selectEndpoint(entry: ApiEndpoint) {
    setEndpointId(entry.id);
    setBody(entry.method === 'POST' ? (entry.body ?? '{}') : '');
    setResult(null);
    setError(null);
  }

  async function loadSample() {
    setBusy('sample');
    setError(null);
    try {
      const sample = await buildSampleBody(endpoint.id);
      setBody(sample === null ? '' : JSON.stringify(sample, null, 2));
      setResult(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to generate a sample.');
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    setBusy('send');
    setError(null);
    try {
      const started = performance.now();
      let response: Response;
      if (endpoint.method === 'GET') {
        response = await fetch(endpoint.path, { cache: 'no-store' });
      } else {
        const parsed = body.trim() ? (JSON.parse(body) as unknown) : undefined;
        if (parsed === undefined) throw new Error('A JSON request body is required.');
        response = await fetch(endpoint.path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(parsed),
          cache: 'no-store',
        });
      }
      const text = await response.text();
      let parsedBody: unknown = text;
      try {
        parsedBody = text ? JSON.parse(text) : {};
      } catch {
        // Keep text.
      }
      const durationMs = Math.round((performance.now() - started) * 100) / 100;
      setResult({
        status: response.status,
        ok: response.ok,
        durationMs,
        requestId: response.headers.get('x-request-id'),
        body: parsedBody,
      });
      if (verificationEndpoints.has(endpoint.id)) {
        const valid = Boolean((parsedBody as { valid?: boolean })?.valid);
        recordActivity({ kind: 'verification', algorithm: endpoint.path.split('/').slice(-1)[0] ?? 'api', outcome: valid ? 'success' : 'failure', durationMs });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.');
    } finally {
      setBusy(null);
    }
  }

  const curl = useMemo(() => {
    if (endpoint.method === 'GET') return `curl -s "https://<your-host>${endpoint.path}"`;
    return `curl -s -X POST "https://<your-host>${endpoint.path}" \\\n  -H "content-type: application/json" \\\n  -d '${body.replace(/\n\s*/g, ' ')}'`;
  }, [endpoint, body]);

  return (
    <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
      <div className="space-y-1.5">
        {apiEndpoints.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => selectEndpoint(entry)}
            className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
              entry.id === endpointId ? 'border-primary/40 bg-primary/[0.08]' : 'border-line bg-surface/60 hover:border-line-strong'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`mono text-[9px] font-semibold ${entry.method === 'GET' ? 'text-info' : 'text-primary-strong'}`}>{entry.method}</span>
              {verificationEndpoints.has(entry.id) ? <span className="text-[9px] uppercase tracking-[0.08em] text-faint">verify</span> : null}
            </div>
            <div className="mt-1 text-xs font-medium text-ink">{entry.title}</div>
            <div className="mono mt-0.5 truncate text-[9.5px] text-faint">{entry.path}</div>
          </button>
        ))}
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-line bg-surface/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant={endpoint.method === 'GET' ? 'info' : 'brand'}>{endpoint.method}</Badge>
                <span className="mono text-xs text-ink">{endpoint.path}</span>
              </div>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted">{endpoint.summary}</p>
            </div>
            <Badge variant="neutral">v1</Badge>
          </div>

          {endpoint.method === 'POST' ? (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-2xs font-medium uppercase tracking-[0.08em] text-faint">Request body</span>
                <button type="button" onClick={() => setBody(endpoint.body ?? '{}')} className="text-2xs text-faint hover:text-ink">
                  <RefreshCw className="mr-1 inline h-3 w-3" /> Reset shape
                </button>
              </div>
              <Textarea value={body} onChange={(event) => setBody(event.target.value)} className="min-h-[190px]" spellCheck={false} />
            </div>
          ) : (
            <div className="mt-3 rounded-lg border border-line bg-black/20 px-3 py-3 text-2xs text-faint">
              This endpoint has no request body.
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={send} disabled={busy !== null}>
              {busy === 'send' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Send request
            </Button>
            {endpoint.method === 'POST' ? (
              <Button size="sm" variant="secondary" onClick={loadSample} disabled={busy !== null}>
                {busy === 'sample' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Braces className="h-3.5 w-3.5" />}
                Load valid sample
              </Button>
            ) : null}
          </div>

          {endpoint.notes ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-warning/20 bg-warning/[0.04] px-3 py-2 text-2xs leading-relaxed text-muted">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
              {endpoint.notes}
            </div>
          ) : null}
          {error ? <Callout variant="danger" className="mt-3" title="Request error">{error}</Callout> : null}
        </div>

        <div className="grid gap-3 xl:grid-cols-[1fr_1fr]">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Response</span>
              {result ? (
                <div className="flex items-center gap-2 text-2xs">
                  <span className={`rounded-full border px-2 py-0.5 font-semibold ${result.ok ? 'border-success/30 bg-success/[0.08] text-success' : 'border-danger/30 bg-danger/[0.08] text-danger'}`}>
                    HTTP {result.status}
                  </span>
                  <span className="tabular text-faint">{result.durationMs} ms</span>
                </div>
              ) : null}
            </div>
            {result ? (
              <CodeBlock
                title="response.json"
                code={JSON.stringify(result.body, null, 2)}
                maxHeight={340}
                actions={result.requestId ? <span className="mono text-[9px] text-faint">req {result.requestId.slice(0, 8)}</span> : null}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-line px-4 py-12 text-center text-2xs text-faint">
                Send a request to inspect the live response.
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-faint">
                <Terminal className="h-3 w-3" /> curl
              </span>
              <button type="button" onClick={() => navigator.clipboard.writeText(curl)} className="text-2xs text-faint hover:text-ink">
                <Copy className="mr-1 inline h-3 w-3" /> Copy
              </button>
            </div>
            <CodeBlock title="shell" code={curl} language="bash" maxHeight={340} />
          </div>
        </div>

        <div className="text-2xs leading-relaxed text-faint">
          Requests are rate limited per client (60/min in this process) and bodies are capped at 96 KiB. This deployment has no
          API-key authentication; do not treat the public endpoint as an authorisation boundary. Demo issuance and commitment
          opening endpoints are for evaluation only.
        </div>
      </div>
    </div>
  );
}
