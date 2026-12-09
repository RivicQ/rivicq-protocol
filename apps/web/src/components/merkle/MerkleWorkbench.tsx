'use client';

import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, GitBranch, Layers, Loader2, RefreshCw, ShieldCheck, Workflow } from 'lucide-react';
import {
  POSEIDON_COMMITMENT_ALGORITHM,
  PoseidonMerkleTree,
  verifyMerkleProof,
  type MerkleProof,
  type MerkleTreeSnapshot,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock, DownloadButton } from '@/components/ui/CodeBlock';
import { Field, Textarea } from '@/components/ui/Input';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { fetchJson } from '@/lib/client/http';
import { labelToLeaf } from '@/lib/client/demo-data';
import { recordActivity } from '@/lib/client/activity';
import { cn, shortHex } from '@/lib/utils';

const DEFAULT_RECORDS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'].join('\n');

interface ApiResponse {
  valid?: boolean;
  reason?: string;
  requestId?: string;
  verificationMs?: number;
  error?: { message: string };
}

function flipLastHex(value: string): string {
  if (!value.startsWith('0x')) return value;
  const last = value.slice(-1);
  return value.slice(0, -1) + (last === '1' ? '2' : '1');
}

export function MerkleWorkbench() {
  const [records, setRecords] = useState(DEFAULT_RECORDS);
  const [snapshot, setSnapshot] = useState<MerkleTreeSnapshot | null>(null);
  const [proof, setProof] = useState<MerkleProof | null>(null);
  const [selected, setSelected] = useState(0);
  const [verdict, setVerdict] = useState<{ valid: boolean; reason?: string; requestId?: string; verificationMs?: number; source: 'local' | 'api' } | null>(null);
  const [busy, setBusy] = useState<'build' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tampered, setTampered] = useState<string | null>(null);
  const treeRef = useRef<PoseidonMerkleTree | null>(null);

  const labelList = useMemo(
    () =>
      records
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 16),
    [records],
  );

  function build(index = Math.min(selected, Math.max(0, labelList.length - 1))) {
    setBusy('build');
    setError(null);
    setVerdict(null);
    setTampered(null);
    try {
      if (labelList.length === 0) throw new Error('Add at least one record label.');
      const tree = PoseidonMerkleTree.fromLeaves(labelList.map(labelToLeaf));
      treeRef.current = tree;
      setSnapshot(tree.snapshot());
      setSelected(index);
      setProof(tree.getProof(index));
      recordActivity({ kind: 'merkle', algorithm: POSEIDON_COMMITMENT_ALGORITHM, outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to build tree.');
      recordActivity({ kind: 'merkle', algorithm: POSEIDON_COMMITMENT_ALGORITHM, outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function selectLeaf(index: number) {
    const tree = treeRef.current;
    if (!tree) return;
    setSelected(index);
    setProof(tree.getProof(index));
    setVerdict(null);
    setTampered(null);
  }

  function verifyLocal() {
    if (!proof) return;
    setBusy('local');
    try {
      const result = verifyMerkleProof(proof);
      setVerdict({ ...result, source: 'local' });
      recordActivity({ kind: 'verification', algorithm: POSEIDON_COMMITMENT_ALGORITHM, outcome: result.valid ? 'success' : 'failure' });
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!proof) return;
    setBusy('api');
    setError(null);
    try {
      const result = await fetchJson<ApiResponse>('/api/v1/merkle/verify', { method: 'POST', body: JSON.stringify(proof) });
      const valid = result.body.valid === true;
      setVerdict({
        valid,
        reason: result.body.reason ?? result.body.error?.message,
        requestId: result.body.requestId,
        verificationMs: result.body.verificationMs,
        source: 'api',
      });
      recordActivity({ kind: 'verification', algorithm: POSEIDON_COMMITMENT_ALGORITHM, outcome: valid ? 'success' : 'failure', durationMs: result.body.verificationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification request failed.');
    } finally {
      setBusy(null);
    }
  }

  function tamper(field: 'leaf' | 'root' | 'sibling') {
    if (!proof) return;
    const next = { ...proof };
    if (field === 'leaf') next.leaf = flipLastHex(proof.leaf);
    if (field === 'root') next.root = flipLastHex(proof.root);
    if (field === 'sibling' && proof.pathElements[0]) {
      next.pathElements = [...proof.pathElements];
      next.pathElements[0] = flipLastHex(proof.pathElements[0]);
    }
    setProof(next);
    setVerdict(null);
    setTampered(field === 'leaf' ? 'leaf' : field === 'root' ? 'root' : 'sibling path element');
  }

  const verifyPath = useMemo(() => {
    if (!proof || !snapshot) return new Set<string>();
    const set = new Set<string>();
    let index = proof.index;
    for (let level = 0; level < proof.depth; level++) {
      const sibling = (index ^ 1);
      set.add(`${level}:${sibling}`);
      index = Math.floor(index / 2);
    }
    return set;
  }, [proof, snapshot]);

  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <div className="space-y-4 rounded-xl border border-line bg-surface/70 p-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Dataset</h2>
          <p className="mt-1 text-2xs leading-relaxed text-muted">
            One synthetic label per line. Labels are hashed into BN254 field elements. Do not paste personal data; this is a
            public playground.
          </p>
        </div>
        <Field label="Record labels" hint={`${labelList.length} / 16`}>
          <Textarea value={records} onChange={(event) => setRecords(event.target.value)} className="min-h-[170px]" spellCheck={false} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" onClick={() => build()} disabled={busy !== null}>
            {busy === 'build' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitBranch className="h-3.5 w-3.5" />}
            Build tree
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setRecords(DEFAULT_RECORDS);
              setSnapshot(null);
              setProof(null);
              setVerdict(null);
              setTampered(null);
              treeRef.current = null;
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>

        {snapshot ? (
          <div className="space-y-2 border-t border-line pt-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-line bg-black/20 px-2 py-2">
                <div className="text-[9px] uppercase tracking-[0.08em] text-faint">Leaves</div>
                <div className="text-sm font-semibold tabular text-ink">{snapshot.leafCount}</div>
              </div>
              <div className="rounded-lg border border-line bg-black/20 px-2 py-2">
                <div className="text-[9px] uppercase tracking-[0.08em] text-faint">Depth</div>
                <div className="text-sm font-semibold tabular text-ink">{snapshot.depth}</div>
              </div>
              <div className="rounded-lg border border-line bg-black/20 px-2 py-2">
                <div className="text-[9px] uppercase tracking-[0.08em] text-faint">Capacity</div>
                <div className="text-sm font-semibold tabular text-ink">{snapshot.capacity}</div>
              </div>
            </div>
            <div className="rounded-lg border border-line bg-[#08080d] p-2.5">
              <div className="text-[9px] uppercase tracking-[0.08em] text-faint">Root</div>
              <div className="mono mt-1 break-all text-[10.5px] leading-relaxed text-ink">{snapshot.root}</div>
            </div>
          </div>
        ) : null}

        <Callout variant="info" title="How padding works">
          The tree pads with zero leaves to the next power of two. A leaf index and the left/right path indices fully determine the
          position; mismatched indices are rejected by the verifier.
        </Callout>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-line bg-surface/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary-strong" />
              <h2 className="text-sm font-semibold text-ink">Tree snapshot</h2>
            </div>
            <Badge variant="implemented" dot>Poseidon · BN254</Badge>
          </div>

          {snapshot ? (
            <div className="mt-3 space-y-3 overflow-x-auto pb-2">
              {snapshot.levels.map((level, levelIndex) => {
                const isLeafLevel = levelIndex === 0;
                return (
                  <div key={levelIndex} className="min-w-fit">
                    <div className="mb-1 flex items-center gap-2 text-[9px] uppercase tracking-[0.1em] text-faint">
                      {isLeafLevel ? 'Leaves' : levelIndex === snapshot.depth ? 'Root' : `Level ${levelIndex}`}
                    </div>
                    <div className="flex items-center gap-1">
                      {level.map((value, index) => {
                        const selectedLeaf = isLeafLevel && index === selected;
                        const onPath = verifyPath.has(`${levelIndex}:${index}`);
                        return (
                          <button
                            key={`${levelIndex}-${index}`}
                            type="button"
                            disabled={!isLeafLevel || index >= snapshot.leafCount}
                            onClick={() => selectLeaf(index)}
                            title={value}
                            className={cn(
                              'mono h-7 shrink-0 rounded border px-1 text-[8.5px] leading-7 transition-colors',
                              selectedLeaf
                                ? 'border-primary bg-primary/20 text-primary-strong'
                                : onPath
                                  ? 'border-primary/35 bg-primary/[0.07] text-ink'
                                  : 'border-line bg-black/30 text-faint',
                              isLeafLevel && index < snapshot.leafCount ? 'cursor-pointer hover:border-line-strong hover:text-ink' : 'cursor-default',
                              index >= snapshot.leafCount && 'opacity-40',
                            )}
                          >
                            {levelIndex === 0 ? `#${index}` : shortHex(value, 4, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <div className="pt-1 text-[10px] text-faint">
                Click a leaf to generate its inclusion proof. Highlighted boxes are the sibling path used by the proof.
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-lg border border-dashed border-line px-4 py-10 text-center text-xs text-faint">
              Build a tree to inspect its levels and inclusion paths.
            </div>
          )}
        </div>

        {proof ? (
          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <div className="space-y-3 rounded-xl border border-line bg-surface/70 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">Inclusion proof</h2>
                <Badge variant="neutral">leaf #{proof.index}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={busy !== null}>
                  <ShieldCheck className="h-3.5 w-3.5" /> Verify locally
                </Button>
                <Button size="sm" variant="secondary" onClick={verifyApi} disabled={busy !== null}>
                  {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Workflow className="h-3.5 w-3.5" />}
                  Verify via API
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                <span className="flex w-full items-center gap-1.5 text-2xs text-faint">
                  <AlertTriangle className="h-3 w-3" /> Tamper controls
                </span>
                <Button size="sm" variant="ghost" onClick={() => tamper('leaf')} disabled={busy !== null}>Change leaf</Button>
                <Button size="sm" variant="ghost" onClick={() => tamper('root')} disabled={busy !== null}>Change root</Button>
                <Button size="sm" variant="ghost" onClick={() => tamper('sibling')} disabled={busy !== null}>Change sibling</Button>
              </div>
              {tampered ? (
                <Callout variant="warning" title={`Modified ${tampered}`}>
                  This artifact should now fail verification. The verifier does not know which field you edited; it only
                  recomputes the path.
                </Callout>
              ) : null}
              {error ? <Callout variant="danger" title="Error">{error}</Callout> : null}
              {verdict ? (
                <ResultBanner
                  valid={verdict.valid}
                  title={verdict.valid ? 'Inclusion verified' : 'Proof rejected'}
                  reason={verdict.reason}
                  durationMs={verdict.verificationMs}
                />
              ) : (
                <ResultBanner valid={null} />
              )}
              {verdict?.requestId ? <div className="mono text-2xs text-faint">requestId {verdict.requestId}</div> : null}
            </div>

            <CodeBlock
              title="Public proof artifact"
              code={JSON.stringify(proof, null, 2)}
              maxHeight={330}
              actions={<DownloadButton data={JSON.stringify(proof, null, 2)} filename="rivicq-merkle-proof.json" />}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
