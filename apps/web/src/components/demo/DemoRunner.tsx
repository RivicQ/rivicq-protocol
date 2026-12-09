'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Circle,
  Fingerprint,
  GitBranch,
  Loader2,
  LockKeyhole,
  Play,
  ShieldCheck,
  Workflow,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { fetchJson, generateNonce } from '@/lib/client/http';
import { labelToLeaf } from '@/lib/client/demo-data';
import { recordActivity } from '@/lib/client/activity';
import { bytesToUtf8 } from '@rivicq/protocol-core';
import {
  DEMO_ISSUER,
  ECIES_ALGORITHM,
  KNOWLEDGE_ALGORITHM,
  POSEIDON_COMMITMENT_ALGORITHM,
  PRESENTATION_ALGORITHM,
  PoseidonMerkleTree,
  createKnowledgeProof,
  decryptEcies,
  encryptEcies,
  generateEciesKeyPair,
  generateKeyPair,
  issueCredential,
  presentCredential,
  verifyKnowledgeProof,
  verifyMerkleProof,
  verifyCredentialPresentation,
} from '@rivicq/protocol-core';

type WorkflowId = 'knowledge' | 'merkle' | 'credential' | 'ecies';

interface Step {
  label: string;
  status: 'pending' | 'done' | 'failed';
  detail?: string;
  durationMs?: number;
}

interface Workflow {
  id: WorkflowId;
  title: string;
  detail: string;
  icon: typeof Workflow;
  run: (push: (step: Omit<Step, 'status'> & { status?: Step['status'] }) => void) => Promise<{ output: unknown; ok: boolean }>;
}

const workflows: Workflow[] = [
  {
    id: 'knowledge',
    title: 'Proof of knowledge',
    detail: 'Schnorr proof bound to a message, verified locally and by the API.',
    icon: Workflow,
    async run(push) {
      const start = performance.now();
      const pair = generateKeyPair();
      const message = 'RivicQ guided demo — knowledge proof';
      const proof = createKnowledgeProof(pair.privateKey, message);
      push({ label: 'Generated session keypair and proof', detail: 'Private key stayed in memory', durationMs: elapsed(start) });
      const local = verifyKnowledgeProof({ publicKey: pair.publicKey, message }, proof);
      push({ label: 'Local verification', status: local.valid ? 'done' : 'failed', detail: local.valid ? 'Equation holds' : local.reason, durationMs: elapsed(start) });
      const api = await postJson('/api/v1/verify/knowledge', { publicKey: pair.publicKey, message, proof });
      push({ label: 'Independent API verification', status: api.valid ? 'done' : 'failed', detail: api.reason ?? (api.valid ? 'Accepted' : 'Rejected'), durationMs: api.verificationMs });
      recordActivity({ kind: 'proof', algorithm: KNOWLEDGE_ALGORITHM, outcome: 'success', durationMs: elapsed(start) });
      return { ok: api.valid === true, output: { algorithm: KNOWLEDGE_ALGORITHM, publicKey: pair.publicKey, message, localValid: local.valid, apiValid: api.valid, requestId: api.requestId, verificationMs: api.verificationMs } };
    },
  },
  {
    id: 'merkle',
    title: 'Merkle inclusion',
    detail: 'Poseidon tree over synthetic records, root and inclusion proof.',
    icon: GitBranch,
    async run(push) {
      const start = performance.now();
      const labels = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
      const tree = PoseidonMerkleTree.fromLeaves(labels.map(labelToLeaf));
      push({ label: 'Built Poseidon Merkle tree', detail: `${labels.length} leaves · depth ${tree.depth}`, durationMs: elapsed(start) });
      const proof = tree.getProof(3);
      const local = verifyMerkleProof(proof);
      push({ label: 'Verified inclusion path locally', status: local.valid ? 'done' : 'failed', detail: local.valid ? 'Path reconstructs the root' : local.reason, durationMs: elapsed(start) });
      const api = await postJson('/api/v1/merkle/verify', proof);
      push({ label: 'Independent API verification', status: api.valid ? 'done' : 'failed', detail: api.reason ?? (api.valid ? 'Accepted' : 'Rejected'), durationMs: api.verificationMs });
      recordActivity({ kind: 'merkle', algorithm: POSEIDON_COMMITMENT_ALGORITHM, outcome: 'success', durationMs: elapsed(start) });
      return { ok: api.valid === true, output: { algorithm: POSEIDON_COMMITMENT_ALGORITHM, root: tree.root, depth: tree.depth, leafCount: tree.leafCount, testedLeafIndex: 3, localValid: local.valid, apiValid: api.valid, requestId: api.requestId } };
    },
  },
  {
    id: 'credential',
    title: 'Selective disclosure',
    detail: 'Demo credential, two disclosed attributes, nonce-bound holder proof.',
    icon: Fingerprint,
    async run(push) {
      const start = performance.now();
      const holder = generateKeyPair();
      const issued = issueCredential({
        issuerPrivateKey: DEMO_ISSUER.privateKey,
        issuerId: DEMO_ISSUER.issuerId,
        holderPublicKey: holder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
          { name: 'fullName', value: 'Ada Lovelace (fictional)' },
        ],
      });
      push({ label: 'Issued demo credential', detail: 'Public demo issuer key; no real identity assurance', durationMs: elapsed(start) });
      const nonce = generateNonce();
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['country', 'membershipTier'],
        nonce,
      });
      push({ label: 'Built selective presentation', detail: 'fullName withheld; two attributes disclosed', durationMs: elapsed(start) });
      const local = verifyCredentialPresentation(presentation, { trustedIssuers: [DEMO_ISSUER.publicKey] });
      push({ label: 'Local verification', status: local.valid ? 'done' : 'failed', detail: local.valid ? 'Issuer, openings and holder proof valid' : local.reason, durationMs: elapsed(start) });
      const api = await postJson('/api/v1/credentials/verify', { presentation, nonce });
      push({ label: 'Independent API verification', status: api.valid ? 'done' : 'failed', detail: api.reason ?? (api.valid ? 'Accepted' : 'Rejected'), durationMs: api.verificationMs });
      recordActivity({ kind: 'credential', algorithm: PRESENTATION_ALGORITHM, outcome: 'success', durationMs: elapsed(start) });
      return { ok: api.valid === true, output: { algorithm: PRESENTATION_ALGORITHM, issuer: DEMO_ISSUER.issuerId, disclosed: api.disclosed ?? local.disclosed, withheld: ['fullName'], localValid: local.valid, apiValid: api.valid, requestId: api.requestId, warning: 'Demo issuer only. Not an identity verification.' } };
    },
  },
  {
    id: 'ecies',
    title: 'Encrypted payload',
    detail: 'P-256 ECDH, HKDF-SHA-256 and AES-256-GCM with AAD binding.',
    icon: LockKeyhole,
    async run(push) {
      const start = performance.now();
      const recipient = await generateEciesKeyPair();
      const plaintext = 'Confidential demo payload for RivicQ Protocol.';
      const envelope = await encryptEcies(plaintext, recipient.publicKeyJwk, 'demo-aad');
      push({ label: 'Encrypted payload', detail: 'Ephemeral ECDH + AES-256-GCM', durationMs: elapsed(start) });
      const decrypted = bytesToUtf8(await decryptEcies(envelope, recipient.privateKeyJwk));
      push({ label: 'Decrypted with recipient key', status: decrypted === plaintext ? 'done' : 'failed', detail: decrypted === plaintext ? 'Plaintext recovered' : 'Unexpected plaintext', durationMs: elapsed(start) });
      let tamperRejected = false;
      try {
        const wrongRecipient = await generateEciesKeyPair();
        await decryptEcies(envelope, wrongRecipient.privateKeyJwk);
      } catch {
        tamperRejected = true;
      }
      push({ label: 'Wrong-key decryption rejected', status: tamperRejected ? 'done' : 'failed', detail: tamperRejected ? 'AES-GCM authentication failed' : 'Unexpectedly decrypted' });
      recordActivity({ kind: 'encryption', algorithm: ECIES_ALGORITHM, outcome: tamperRejected ? 'success' : 'failure', durationMs: elapsed(start) });
      return { ok: decrypted === plaintext && tamperRejected, output: { algorithm: ECIES_ALGORITHM, envelope, recovered: decrypted, wrongKeyRejected: tamperRejected } };
    },
  },
];

function elapsed(start: number): number {
  return Math.round((performance.now() - start) * 100) / 100;
}

interface ApiLike {
  valid?: boolean;
  reason?: string;
  requestId?: string;
  verificationMs?: number;
  disclosed?: Record<string, string>;
  error?: { message: string };
}

async function postJson(path: string, body: unknown): Promise<ApiLike> {
  try {
    const result = await fetchJson<ApiLike>(path, { method: 'POST', body: JSON.stringify(body) });
    if (!result.ok && result.body.error) {
      return { valid: false, reason: result.body.error.message, requestId: result.body.requestId };
    }
    return result.body;
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : 'Request failed.' };
  }
}

const workflowLinks: Record<WorkflowId, { href: string; label: string }> = {
  knowledge: { href: '/studio', label: 'Open Proof Studio' },
  merkle: { href: '/merkle', label: 'Open Merkle explorer' },
  credential: { href: '/identity', label: 'Open identity workbench' },
  ecies: { href: '/docs/PROTOCOL_DEPLOYMENT', label: 'Read deployment notes' },
};

export function DemoRunner() {
  const [active, setActive] = useState<WorkflowId>('knowledge');
  const [steps, setSteps] = useState<Step[]>([]);
  const [output, setOutput] = useState<unknown>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workflow = useMemo(() => workflows.find((entry) => entry.id === active)!, [active]);

  function selectWorkflow(id: string) {
    setActive(id as WorkflowId);
    setSteps([]);
    setOutput(null);
    setOk(null);
    setError(null);
  }

  async function run() {
    setRunning(true);
    setSteps([]);
    setOutput(null);
    setOk(null);
    setError(null);
    const collected: Step[] = [];
    const push = (step: Omit<Step, 'status'> & { status?: Step['status'] }) => {
      collected.push({ ...step, status: step.status ?? 'done' });
      setSteps([...collected]);
    };
    try {
      const result = await workflow.run(push);
      setOutput(result.output);
      setOk(result.ok);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workflow failed.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {workflows.map((entry) => {
          const Icon = entry.icon;
          const selected = entry.id === active;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => selectWorkflow(entry.id)}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                selected ? 'border-primary/45 bg-primary/[0.08]' : 'border-line bg-surface/60 hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`h-4 w-4 ${selected ? 'text-primary-strong' : 'text-muted'}`} />
                {selected ? <Badge variant="brand">Selected</Badge> : null}
              </div>
              <div className="mt-2.5 text-xs font-semibold text-ink">{entry.title}</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">{entry.detail}</p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
        <div className="rounded-xl border border-line bg-surface/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">{workflow.title}</h2>
              <p className="mt-0.5 text-2xs text-faint">Runs entirely in this browser, except the explicit API verification step.</p>
            </div>
            <Button size="sm" variant="primary" onClick={run} disabled={running}>
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {steps.length ? 'Run again' : 'Run workflow'}
            </Button>
          </div>

          <div className="mt-4 space-y-2">
            {steps.length === 0 && !running ? (
              <div className="rounded-lg border border-dashed border-line px-4 py-10 text-center">
                <Boxes className="mx-auto h-5 w-5 text-faint" />
                <div className="mt-2 text-xs font-medium text-muted">No run yet</div>
                <p className="mt-1 text-2xs text-faint">Run the workflow to see a fresh artifact and both verification paths.</p>
              </div>
            ) : null}
            {steps.map((step, index) => (
              <div key={`${step.label}-${index}`} className="flex items-start gap-2.5 rounded-lg border border-line bg-black/20 px-3 py-2.5">
                {step.status === 'pending' ? (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
                ) : step.status === 'failed' ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-ink">{step.label}</span>
                    {step.durationMs !== undefined ? <span className="text-2xs tabular text-faint">{step.durationMs} ms</span> : null}
                  </div>
                  {step.detail ? <p className="mt-0.5 text-2xs leading-relaxed text-muted">{step.detail}</p> : null}
                </div>
              </div>
            ))}
          </div>

          {error ? <Callout variant="danger" className="mt-3" title="Workflow error">{error}</Callout> : null}
          {ok !== null ? (
            <div className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs ${ok ? 'border-success/30 bg-success/[0.07] text-success' : 'border-danger/30 bg-danger/[0.07] text-danger'}`}>
              {ok ? <ShieldCheck className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {ok ? 'Workflow completed with an accepted artifact.' : 'Workflow completed but verification did not accept the artifact.'}
            </div>
          ) : null}

          <div className="mt-3 border-t border-line pt-3">
            <Link href={workflowLinks[active].href} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-strong hover:underline underline-offset-2">
              {workflowLinks[active].label} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="space-y-3">
          <CodeBlock title="Run result — public data only" code={output ? JSON.stringify(output, null, 2) : '// Run a workflow to produce a result.'} maxHeight={420} />
          <Callout variant="warning" title="Demo boundary">
            These runs are real cryptographic operations, but the statements are synthetic and keys are generated for this session.
            Nothing here is a production identity, financial or compliance assertion.
          </Callout>
        </div>
      </div>
    </div>
  );
}
