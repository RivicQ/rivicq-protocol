'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Braces,
  Fingerprint,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import {
  PEDERSEN_ALGORITHM,
  RANGE_ALGORITHM,
  KNOWLEDGE_ALGORITHM,
  createKnowledgeProof,
  createPedersenCommitment,
  createRangeProof,
  generateKeyPair,
  verifyKnowledgeProof,
  verifyPedersenCommitment,
  verifyRangeProof,
  type PedersenCommitmentResult,
  type RangeProof,
} from '@rivicq/protocol-core';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { CodeBlock, CopyButton, DownloadButton } from '@/components/ui/CodeBlock';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { Tabs } from '@/components/ui/Tabs';
import { fetchJson } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { formatMs } from '@/lib/utils';

type Verdict = {
  valid: boolean;
  reason?: string;
  requestId?: string;
  verificationMs?: number;
  engine?: string;
  source: 'local' | 'api';
};

type ApiVerifyResponse = {
  valid: boolean;
  reason?: string;
  requestId?: string;
  verificationMs?: number;
  engine?: { name?: string; version?: string } | string;
};

const tabs = [
  { id: 'knowledge', label: 'Knowledge proof' },
  { id: 'range', label: 'Range proof' },
  { id: 'commitment', label: 'Commitment' },
];

function parseJsonObject(text: string): Record<string, unknown> {
  const value = JSON.parse(text) as unknown;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Artifact must be a JSON object.');
  return value as Record<string, unknown>;
}

function engineLabel(engine: ApiVerifyResponse['engine']): string | undefined {
  if (!engine) return undefined;
  if (typeof engine === 'string') return engine;
  return [engine.name, engine.version].filter(Boolean).join(' ');
}

async function verifyThroughApi(path: string, body: unknown): Promise<Verdict> {
  try {
    const result = await fetchJson<ApiVerifyResponse>(path, { method: 'POST', body: JSON.stringify(body) });
    return {
      valid: result.body.valid === true,
      reason: result.body.reason,
      requestId: result.body.requestId,
      verificationMs: result.body.verificationMs,
      engine: engineLabel(result.body.engine),
      source: 'api',
    };
  } catch (error) {
    return {
      valid: false,
      reason: error instanceof Error ? error.message : 'Network request failed.',
      source: 'api',
    };
  }
}

export function ProofStudio() {
  const [tab, setTab] = useState('knowledge');
  return (
    <div className="space-y-5">
      <Callout variant="warning" title="Witness boundary">
        Proof generation runs in this browser. Private keys, values, blindings and credential vaults are never sent to the API,
        written to storage or included in artifacts. The API receives public artifacts only. Keys and witnesses are regenerated
        when you reload this page.
      </Callout>

      <Tabs items={tabs} active={tab} onChange={setTab} />

      <div hidden={tab !== 'knowledge'}>
        <KnowledgePanel />
      </div>
      <div hidden={tab !== 'range'}>
        <RangePanel />
      </div>
      <div hidden={tab !== 'commitment'}>
        <CommitmentPanel />
      </div>

      <div className="rounded-xl border border-line bg-surface/50 p-4">
        <div className="flex items-start gap-2.5">
          <Braces className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
          <div>
            <div className="text-xs font-semibold text-ink">What these proofs do — and do not — establish</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              These are honest interactive-workflow demos over formally scoped statements. A valid range proof does not prove an
              age, income or credit score is true in the real world; it proves a committed number lies in a numeric interval under
              the stated assumptions. See{' '}
              <Link href="/security" className="text-primary-strong underline underline-offset-2">
                Security &amp; Trust
              </Link>{' '}
              and{' '}
              <Link href="/docs/KNOWN_LIMITATIONS" className="text-primary-strong underline underline-offset-2">
                Known limitations
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function VerdictCard({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) return null;
  return (
    <div className="space-y-2">
      <ResultBanner
        valid={verdict.valid}
        title={verdict.valid ? 'Valid artifact' : 'Rejected'}
        reason={verdict.reason}
        durationMs={verdict.verificationMs}
        engine={verdict.engine}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-faint">
        <span className="uppercase tracking-[0.08em]">{verdict.source === 'api' ? 'Verified by API' : 'Verified locally'}</span>
        {verdict.requestId ? <span className="mono">requestId {verdict.requestId}</span> : null}
        {verdict.verificationMs !== undefined ? <span className="tabular">{formatMs(verdict.verificationMs)}</span> : null}
        {verdict.engine ? <span className="mono">{verdict.engine}</span> : null}
      </div>
    </div>
  );
}

function KnowledgePanel() {
  const [pair, setPair] = useState<{ privateKey: string; publicKey: string } | null>(null);
  const [message, setMessage] = useState('RivicQ Protocol session statement — demo only');
  const [proofText, setProofText] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState<'generate' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    setPair(generateKeyPair());
  }, []);

  const artifact = useMemo(() => {
    if (!pair || !proofText) return '';
    try {
      return JSON.stringify({ publicKey: pair.publicKey, message, proof: JSON.parse(proofText) }, null, 2);
    } catch {
      return '';
    }
  }, [pair, message, proofText]);

  async function generate() {
    if (!pair) return;
    setBusy('generate');
    setError(null);
    try {
      const started = performance.now();
      const proof = createKnowledgeProof(pair.privateKey, message);
      setProofText(JSON.stringify(proof, null, 2));
      setVerdict({ valid: true, source: 'local', engine: KNOWLEDGE_ALGORITHM, verificationMs: Math.round((performance.now() - started) * 100) / 100 });
      recordActivity({ kind: 'proof', algorithm: KNOWLEDGE_ALGORITHM, outcome: 'success', durationMs: Math.round(performance.now() - started) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Proof generation failed.');
      recordActivity({ kind: 'proof', algorithm: KNOWLEDGE_ALGORITHM, outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function verifyLocal() {
    if (!pair) return;
    setBusy('local');
    setError(null);
    try {
      const proof = parseJsonObject(proofText);
      const started = performance.now();
      const result = verifyKnowledgeProof({ publicKey: pair.publicKey, message }, proof);
      const duration = Math.round((performance.now() - started) * 100) / 100;
      setVerdict({ ...result, source: 'local', verificationMs: duration, engine: KNOWLEDGE_ALGORITHM });
      recordActivity({ kind: 'verification', algorithm: KNOWLEDGE_ALGORITHM, outcome: result.valid ? 'success' : 'failure', durationMs: duration });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid artifact.');
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!pair) return;
    setBusy('api');
    setError(null);
    try {
      const proof = parseJsonObject(proofText);
      const result = await verifyThroughApi('/api/v1/verify/knowledge', { publicKey: pair.publicKey, message, proof });
      setVerdict(result);
      recordActivity({ kind: 'verification', algorithm: KNOWLEDGE_ALGORITHM, outcome: result.valid ? 'success' : 'failure', durationMs: result.verificationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid artifact.');
    } finally {
      setBusy(null);
    }
  }

  function tamperMessage() {
    setMessage((current) => `${current} (tampered)`);
    setVerdict(null);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-4 rounded-xl border border-line bg-surface/70 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Schnorr proof of knowledge</h2>
            <div className="mono mt-0.5 text-[10px] text-primary-strong">{KNOWLEDGE_ALGORITHM}</div>
          </div>
          <Badge variant="implemented" dot>
            Implemented
          </Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Proves knowledge of the private key behind a public key, bound to a message. The challenge is recomputed by every
          verifier, so editing the embedded challenge or the message is rejected.
        </p>

        <div className="space-y-3">
          <Field label="Session keypair" hint="Generated in this browser">
            <div className="space-y-2">
              <Input readOnly value={pair?.publicKey ?? 'Generating…'} className="mono text-[11px]" />
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  type={showKey ? 'text' : 'password'}
                  value={pair?.privateKey ?? ''}
                  className="mono text-[11px]"
                  aria-label="Private key"
                />
                <button
                  type="button"
                  className="shrink-0 text-2xs text-faint underline underline-offset-2 hover:text-ink"
                  onClick={() => setShowKey((value) => !value)}
                >
                  {showKey ? 'Hide' : 'Reveal'}
                </button>
              </div>
            </div>
          </Field>

          <Field label="Statement message" hint="Binding context">
            <Input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1024} />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={generate} disabled={!pair || busy !== null}>
              {busy === 'generate' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generate proof
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setPair(generateKeyPair())} disabled={busy !== null}>
              <RefreshCw className="h-3.5 w-3.5" /> New keypair
            </Button>
            <Button size="sm" variant="ghost" onClick={tamperMessage} disabled={!proofText}>
              <AlertTriangle className="h-3.5 w-3.5" /> Tamper message
            </Button>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={!proofText || busy !== null}>
              {busy === 'local' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Verify locally
            </Button>
            <Button size="sm" variant="secondary" onClick={verifyApi} disabled={!proofText || busy !== null}>
              {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Workflow className="h-3.5 w-3.5" />}
              Verify via API
            </Button>
          </div>

          {error ? <Callout variant="danger" title="Input error">{error}</Callout> : null}
          <VerdictCard verdict={verdict} />
        </div>
      </div>

      <div className="space-y-3">
        <CodeBlock
          title="Public artifact"
          code={artifact || '// Generate a proof to produce a verifiable artifact.'}
          actions={
            artifact ? (
              <>
                <CopyButton value={artifact} />
                <DownloadButton data={artifact} filename="rivicq-knowledge-artifact.json" />
              </>
            ) : null
          }
        />
        <div className="rounded-lg border border-line bg-black/20 p-3.5">
          <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Artifact editor</div>
          <p className="mt-1 text-2xs leading-relaxed text-muted">
            Edit the proof JSON and re-verify. This is the same artifact an external party receives; the private key is not part
            of it.
          </p>
          <Textarea
            className="mt-2 min-h-[170px]"
            value={proofText}
            onChange={(event) => setProofText(event.target.value)}
            placeholder="// Generate a proof, then edit or paste an artifact here."
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  );
}

function RangePanel() {
  const [value, setValue] = useState('42');
  const [bits, setBits] = useState('8');
  const [context, setContext] = useState('demo/age-band/over-18');
  const [proofText, setProofText] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState<'generate' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tampered, setTampered] = useState(false);

  const parsedBits = Number(bits);

  async function generate() {
    setBusy('generate');
    setError(null);
    try {
      const started = performance.now();
      const proof = createRangeProof({ value, bits: parsedBits, context });
      setProofText(JSON.stringify(proof, null, 2));
      setTampered(false);
      const duration = Math.round((performance.now() - started) * 100) / 100;
      setVerdict({ valid: true, source: 'local', engine: RANGE_ALGORITHM, verificationMs: duration });
      recordActivity({ kind: 'proof', algorithm: RANGE_ALGORITHM, outcome: 'success', durationMs: duration });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Proof generation failed.');
      recordActivity({ kind: 'proof', algorithm: RANGE_ALGORITHM, outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function verifyLocal() {
    setBusy('local');
    setError(null);
    try {
      const proof = parseJsonObject(proofText);
      const started = performance.now();
      const result = verifyRangeProof(proof, context);
      const duration = Math.round((performance.now() - started) * 100) / 100;
      setVerdict({ ...result, source: 'local', verificationMs: duration, engine: RANGE_ALGORITHM });
      recordActivity({ kind: 'verification', algorithm: RANGE_ALGORITHM, outcome: result.valid ? 'success' : 'failure', durationMs: duration });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid artifact.');
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    setBusy('api');
    setError(null);
    try {
      const proof = parseJsonObject(proofText);
      const result = await verifyThroughApi('/api/v1/verify/range', { proof, expectedContext: context });
      setVerdict(result);
      recordActivity({ kind: 'verification', algorithm: RANGE_ALGORITHM, outcome: result.valid ? 'success' : 'failure', durationMs: result.verificationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid artifact.');
    } finally {
      setBusy(null);
    }
  }

  function tamper() {
    try {
      const proof = parseJsonObject(proofText) as unknown as RangeProof;
      if (!proof.bitProofs?.[0]?.e0) throw new Error('Generate a range proof first.');
      const original = proof.bitProofs[0].e0;
      const last = original.slice(-1);
      const replacement = last === '1' ? '2' : '1';
      const mutated = {
        ...proof,
        bitProofs: proof.bitProofs.map((bit, index) =>
          index === 0 ? { ...bit, e0: `${original.slice(0, -1)}${replacement}` } : bit,
        ),
      };
      setProofText(JSON.stringify(mutated, null, 2));
      setTampered(true);
      setVerdict(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to tamper artifact.');
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-4 rounded-xl border border-line bg-surface/70 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Pedersen range proof</h2>
            <div className="mono mt-0.5 text-[10px] text-primary-strong">{RANGE_ALGORITHM}</div>
          </div>
          <Badge variant="implemented" dot>
            Implemented
          </Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Proves that a committed value lies in [0, 2<sup>bits</sup>) without revealing it. The value is decomposed into bits, and
          each bit is proven to be 0 or 1 with a CDS94 OR proof. Bounded at 16 bits.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Committed value" hint="Never exported">
            <Input value={value} onChange={(event) => setValue(event.target.value)} inputMode="numeric" />
          </Field>
          <Field label="Bit width">
            <Select value={bits} onChange={(event) => setBits(event.target.value)}>
              <option value="4">4 bits · 0–15</option>
              <option value="8">8 bits · 0–255</option>
              <option value="16">16 bits · 0–65,535</option>
            </Select>
          </Field>
        </div>
        <Field label="Context binding">
          <Input value={context} onChange={(event) => setContext(event.target.value)} maxLength={512} />
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={generate} disabled={busy !== null}>
            {busy === 'generate' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate proof
          </Button>
          <Button size="sm" variant="ghost" onClick={tamper} disabled={!proofText || busy !== null}>
            <AlertTriangle className="h-3.5 w-3.5" /> Tamper bit proof
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={!proofText || busy !== null}>
            {busy === 'local' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            Verify locally
          </Button>
          <Button size="sm" variant="secondary" onClick={verifyApi} disabled={!proofText || busy !== null}>
            {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Workflow className="h-3.5 w-3.5" />}
            Verify via API
          </Button>
        </div>

        {tampered ? (
          <Callout variant="info" title="Artifact modified">
            One branch challenge share was changed. Verification should fail with an invalid branch reason.
          </Callout>
        ) : null}
        {error ? <Callout variant="danger" title="Input error">{error}</Callout> : null}
        <VerdictCard verdict={verdict} />
      </div>

      <div className="space-y-3">
        <CodeBlock
          title="Range proof artifact"
          code={proofText || '// Generate a range proof to inspect the bit proofs.'}
          actions={proofText ? <DownloadButton data={proofText} filename="rivicq-range-proof.json" /> : null}
        />
        <div className="rounded-lg border border-line bg-black/20 p-3.5">
          <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Artifact editor</div>
          <Textarea
            className="mt-2 min-h-[170px]"
            value={proofText}
            onChange={(event) => {
              setProofText(event.target.value);
              setTampered(false);
            }}
            placeholder="// Generate a proof, then edit or paste an artifact here."
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  );
}

function CommitmentPanel() {
  const [value, setValue] = useState('1000');
  const [result, setResult] = useState<PedersenCommitmentResult | null>(null);
  const [openValue, setOpenValue] = useState('1000');
  const [blinding, setBlinding] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState<'generate' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);

  function generate() {
    setBusy('generate');
    setError(null);
    try {
      const next = createPedersenCommitment(BigInt(value));
      setResult(next);
      setOpenValue(value);
      setBlinding(next.blinding);
      setVerdict({ valid: true, source: 'local', engine: PEDERSEN_ALGORITHM });
      recordActivity({ kind: 'commitment', algorithm: PEDERSEN_ALGORITHM, outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Commitment failed.');
      recordActivity({ kind: 'commitment', algorithm: PEDERSEN_ALGORITHM, outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function verifyLocal() {
    if (!result) return;
    setBusy('local');
    setError(null);
    try {
      const check = verifyPedersenCommitment({ commitment: result.commitment, value: openValue, blinding });
      setVerdict({ ...check, source: 'local', engine: PEDERSEN_ALGORITHM });
      recordActivity({ kind: 'verification', algorithm: PEDERSEN_ALGORITHM, outcome: check.valid ? 'success' : 'failure' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid opening.');
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!result) return;
    setBusy('api');
    setError(null);
    try {
      const next = await verifyThroughApi('/api/v1/commitments/verify', {
        commitment: result.commitment,
        value: openValue,
        blinding,
      });
      setVerdict(next);
      recordActivity({ kind: 'verification', algorithm: PEDERSEN_ALGORITHM, outcome: next.valid ? 'success' : 'failure', durationMs: next.verificationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid opening.');
    } finally {
      setBusy(null);
    }
  }

  const opening = result ? JSON.stringify({ commitment: result.commitment, value: openValue, blinding }, null, 2) : '';

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-4 rounded-xl border border-line bg-surface/70 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Pedersen commitment</h2>
            <div className="mono mt-0.5 text-[10px] text-primary-strong">{PEDERSEN_ALGORITHM}</div>
          </div>
          <Badge variant="implemented" dot>
            Implemented
          </Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Commits to a value as C = v·G + r·H. The commitment hides the value; opening it requires both the value and the
          blinding scalar. H is derived by hash-to-curve so RivicQ does not know its discrete log relative to G.
        </p>

        <Field label="Value to commit" hint="0 to 2^64−1">
          <Input value={value} onChange={(event) => setValue(event.target.value)} inputMode="numeric" />
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={generate} disabled={busy !== null}>
            {busy === 'generate' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            Create commitment
          </Button>
        </div>

        {result ? (
          <div className="space-y-3 border-t border-line pt-3">
            <div className="rounded-lg border border-line bg-[#08080d] p-3">
              <div className="flex items-center justify-between">
                <span className="text-2xs uppercase tracking-[0.08em] text-faint">Commitment</span>
                <CopyButton value={result.commitment} />
              </div>
              <div className="mono mt-1.5 break-all text-[11px] text-ink">{result.commitment}</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Claimed value" hint="Edit to test failure">
                <Input value={openValue} onChange={(event) => setOpenValue(event.target.value)} inputMode="numeric" />
              </Field>
              <Field label="Blinding" hint="Opening secret">
                <Input value={blinding} onChange={(event) => setBlinding(event.target.value)} className="mono text-[11px]" />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={busy !== null}>
                {busy === 'local' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                Verify locally
              </Button>
              <Button size="sm" variant="secondary" onClick={verifyApi} disabled={busy !== null}>
                {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Workflow className="h-3.5 w-3.5" />}
                Verify via API
              </Button>
            </div>
          </div>
        ) : null}

        {error ? <Callout variant="danger" title="Input error">{error}</Callout> : null}
        <VerdictCard verdict={verdict} />
      </div>

      <div className="space-y-3">
        <CodeBlock
          title="Commitment + opening"
          code={opening || '// Create a commitment to produce an opening.'}
          actions={opening ? <DownloadButton data={opening} filename="rivicq-commitment-opening.json" /> : null}
        />
        <Callout variant="neutral" title="Opening is private">
          The opening includes the blinding scalar. In a real application, never send the opening to a verifier unless the
          protocol explicitly calls for it; send a proof instead.
        </Callout>
        <div className="rounded-lg border border-line bg-surface/50 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-ink">
            <Fingerprint className="h-3.5 w-3.5 text-primary-strong" /> Try the range proof
          </div>
          <p className="mt-1 text-2xs leading-relaxed text-muted">
            Commitments alone do not prove anything about the committed value. Use the range proof tab to prove the value lies in
            an interval without revealing it.
          </p>
        </div>
      </div>
    </div>
  );
}
