'use client';

import { useMemo, useState } from 'react';
import {
  Loader2,
  Play,
  ScanSearch,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Textarea } from '@/components/ui/Input';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { Tabs } from '@/components/ui/Tabs';
import { fetchJson, generateNonce } from '@/lib/client/http';
import { labelToLeaf } from '@/lib/client/demo-data';
import { recordActivity } from '@/lib/client/activity';
import {
  DEMO_ISSUER,
  PEDERSEN_ALGORITHM,
  POSEIDON_COMMITMENT_ALGORITHM,
  PRESENTATION_ALGORITHM,
  RANGE_ALGORITHM,
  KNOWLEDGE_ALGORITHM,
  createKnowledgeProof,
  createPedersenCommitment,
  createRangeProof,
  generateKeyPair,
  issueCredential,
  presentCredential,
  PoseidonMerkleTree,
} from '@rivicq/protocol-core';

type Kind = 'knowledge' | 'range' | 'commitment' | 'merkle' | 'credential';

interface KindConfig {
  id: Kind;
  label: string;
  path: string;
  algorithm: string;
  description: string;
  sample: () => Promise<unknown>;
}

const kinds: KindConfig[] = [
  {
    id: 'knowledge',
    label: 'Knowledge',
    path: '/api/v1/verify/knowledge',
    algorithm: KNOWLEDGE_ALGORITHM,
    description: 'Schnorr proof that the prover knows the private key behind the stated public key for the stated message.',
    sample: async () => {
      const pair = generateKeyPair();
      const message = 'Verification Explorer sample — RivicQ Protocol v0.2.0-pilot.1';
      return { publicKey: pair.publicKey, message, proof: createKnowledgeProof(pair.privateKey, message) };
    },
  },
  {
    id: 'range',
    label: 'Range',
    path: '/api/v1/verify/range',
    algorithm: RANGE_ALGORITHM,
    description: 'CDS94 OR-proof range proof that a Pedersen commitment opens to a value in [0, 2^bits).',
    sample: async () => {
      const context = 'explorer/demo/range';
      const proof = createRangeProof({ value: '73', bits: 8, context });
      return { proof, expectedContext: context };
    },
  },
  {
    id: 'commitment',
    label: 'Commitment',
    path: '/api/v1/commitments/verify',
    algorithm: PEDERSEN_ALGORITHM,
    description: 'Recomputes a Pedersen commitment from a supplied opening. The opening is private witness material.',
    sample: async () => {
      const commitment = createPedersenCommitment(1337n);
      return { commitment: commitment.commitment, value: '1337', blinding: commitment.blinding };
    },
  },
  {
    id: 'merkle',
    label: 'Merkle',
    path: '/api/v1/merkle/verify',
    algorithm: POSEIDON_COMMITMENT_ALGORITHM,
    description: 'Recomputes a Poseidon inclusion path and compares it with the claimed root.',
    sample: async () => {
      const tree = PoseidonMerkleTree.fromLeaves(['alpha', 'bravo', 'charlie', 'delta', 'echo'].map(labelToLeaf));
      return tree.getProof(2);
    },
  },
  {
    id: 'credential',
    label: 'Credential',
    path: '/api/v1/credentials/verify',
    algorithm: PRESENTATION_ALGORITHM,
    description: 'Verifies an issuer signature, selective-disclosure openings and holder proof bound to a verifier nonce.',
    sample: async () => {
      const holder = generateKeyPair();
      const issued = issueCredential({
        issuerPrivateKey: DEMO_ISSUER.privateKey,
        issuerId: DEMO_ISSUER.issuerId,
        holderPublicKey: holder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'tier', value: 'demo' },
        ],
      });
      const nonce = generateNonce();
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['country'],
        nonce,
      });
      return { presentation, nonce };
    },
  },
];

interface ApiResponse {
  valid?: boolean;
  reason?: string;
  requestId?: string;
  verificationMs?: number;
  engine?: unknown;
  disclosed?: Record<string, string>;
  issuer?: string;
  error?: { code: string; message: string };
}

export function VerificationExplorer() {
  const [kind, setKind] = useState<Kind>('knowledge');
  const [artifact, setArtifact] = useState('');
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [busy, setBusy] = useState<'sample' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const config = useMemo(() => kinds.find((entry) => entry.id === kind)!, [kind]);

  function switchKind(next: string) {
    setKind(next as Kind);
    setArtifact('');
    setResponse(null);
    setError(null);
  }

  async function loadSample() {
    setBusy('sample');
    setError(null);
    setResponse(null);
    try {
      const sample = await config.sample();
      setArtifact(JSON.stringify(sample, null, 2));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to build sample.');
    } finally {
      setBusy(null);
    }
  }

  async function verify() {
    setBusy('verify');
    setError(null);
    try {
      const body = JSON.parse(artifact) as unknown;
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Artifact must be a JSON object.');
      const result = await fetchJson<ApiResponse>(config.path, { method: 'POST', body: JSON.stringify(body) });
      setResponse(result.body);
      const valid = result.body.valid === true;
      recordActivity({ kind: 'verification', algorithm: config.algorithm, outcome: valid ? 'success' : 'failure', durationMs: result.body.verificationMs });
      if (!result.ok && !result.body.error) {
        setError(`HTTP ${result.status}`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification request failed.');
    } finally {
      setBusy(null);
    }
  }

  const verdict = response ? { valid: response.valid === true, reason: response.reason ?? response.error?.message } : null;

  return (
    <div className="space-y-4">
      <Tabs items={kinds.map((entry) => ({ id: entry.id, label: entry.label }))} active={kind} onChange={switchKind} />

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-3 rounded-xl border border-line bg-surface/70 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">{config.label} artifact</h2>
              <div className="mono mt-0.5 text-[10px] text-primary-strong">{config.algorithm}</div>
            </div>
            <Badge variant="implemented" dot>Implemented</Badge>
          </div>
          <p className="text-xs leading-relaxed text-muted">{config.description}</p>
          <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5">
            <span className="text-2xs text-faint">POST </span>
            <span className="mono text-2xs text-ink">{config.path}</span>
          </div>

          <Textarea
            value={artifact}
            onChange={(event) => setArtifact(event.target.value)}
            placeholder="// Load a sample or paste a public artifact envelope."
            className="min-h-[260px]"
            spellCheck={false}
            aria-label="Artifact JSON"
          />

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={loadSample} disabled={busy !== null}>
              {busy === 'sample' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Load sample
            </Button>
            <Button size="sm" variant="primary" onClick={verify} disabled={busy !== null || artifact.trim().length === 0}>
              {busy === 'verify' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Verify via API
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setArtifact('');
                setResponse(null);
                setError(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>

          {error ? <Callout variant="danger" title="Request error">{error}</Callout> : null}
          {verdict ? (
            <div className="space-y-2">
              <ResultBanner
                valid={verdict.valid}
                title={verdict.valid ? 'Artifact verified' : 'Artifact rejected'}
                reason={verdict.reason}
                durationMs={response?.verificationMs}
              />
              {response?.disclosed ? (
                <div className="rounded-lg border border-line bg-black/20 p-3">
                  <div className="text-2xs uppercase tracking-[0.08em] text-faint">Disclosed attributes</div>
                  <div className="mt-1.5 space-y-1">
                    {Object.entries(response.disclosed).map(([key, value]) => (
                      <div key={key} className="flex justify-between text-xs">
                        <span className="text-muted">{key}</span>
                        <span className="mono text-ink">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <ResultBanner valid={null} />
          )}
        </div>

        <div className="space-y-3">
          <CodeBlock
            title="Raw API response"
            code={response ? JSON.stringify(response, null, 2) : '// Response will appear here.'}
            maxHeight={360}
          />
          <Callout variant="neutral" title="Independent verification">
            The browser does not decide this verdict. The artifact is parsed and verified by the server-side engine. Anything you
            paste is treated as untrusted input; validation errors and invalid proofs are rejected, never echoed unsafely.
          </Callout>
          <Callout variant="warning" title="Try tampering">
            Edit any proof field, commitment, message, leaf, root or disclosed value before verifying. Modification should break
            verification. For the credential sample, changing the nonce also fails because the presentation is nonce-bound.
          </Callout>
          {kind === 'commitment' ? (
            <Callout variant="danger" title="Private opening in payload">
              This endpoint verifies an explicit commitment opening, so the request necessarily contains the value and blinding.
              It is included for completeness; prefer proofs when interacting with an untrusted verifier.
            </Callout>
          ) : null}
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-line bg-surface/40 p-3 text-2xs leading-relaxed text-faint">
        <ScanSearch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-strong" />
        Samples are generated locally with fresh randomness every time. No sample or request is stored server-side. The credential
        sample uses the public demo issuer key and is not an identity verification.
      </div>
    </div>
  );
}
