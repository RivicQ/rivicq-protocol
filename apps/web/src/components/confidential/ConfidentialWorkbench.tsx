'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  LockKeyhole,
  Network,
  RefreshCw,
  ShieldCheck,
  Split,
  XCircle,
} from 'lucide-react';
import {
  ARCIUM_RESEARCH_DISCLAIMER,
  combineConfidentialShares,
  createPedersenCommitment,
  generateKeyPair,
  sealConfidentialPayload,
  splitConfidentialSecret,
  verifyExecutionReceipt,
  type CombineConfidentialSharesResult,
  type ConfidentialShare,
  type ExecutionReceipt,
  type SealedComputeEnvelope,
  type SplitConfidentialSecretResult,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Field, Input, Select } from '@/components/ui/Input';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { fetchJson } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { shortHex } from '@/lib/utils';

interface EnclaveKeyResponse {
  enclave: {
    id: string;
    mode: 'demo' | 'configured';
    publicKeyJwk: JsonWebKey;
    signingPublicKey: string;
    policyVersion: string;
    acceptedContext: string;
    maxPlaintextBytes: number;
    maxTtlSeconds: number;
  };
  warnings?: string[];
  requestId?: string;
  error?: { message: string };
}

interface VerifyResponse {
  valid?: boolean;
  verdict?: 'satisfied' | 'not-satisfied' | 'failed';
  result?: Record<string, unknown>;
  receipt?: ExecutionReceipt;
  receiptValid?: boolean;
  confidential?: {
    algorithm: string;
    sessionId: string;
    digest: string;
    singleUse: boolean;
    expiresAt: string;
    mode: 'demo' | 'configured';
  };
  warnings?: string[];
  requestId?: string;
  verificationMs?: number;
  error?: { code?: string; message: string };
}

interface ReceiptVerifyResponse {
  valid?: boolean;
  reason?: string;
  receiptId?: string;
  sessionId?: string;
  verdict?: string;
  error?: { message: string };
}

interface ShamirLab {
  secret: string;
  split: SplitConfidentialSecretResult;
  combined: CombineConfidentialSharesResult;
  insufficient: CombineConfidentialSharesResult;
}

export function ConfidentialWorkbench() {
  const [keyInfo, setKeyInfo] = useState<EnclaveKeyResponse | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [value, setValue] = useState('36');
  const [threshold, setThreshold] = useState('18');
  const [operator, setOperator] = useState<'gte' | 'lte'>('gte');
  const [sealed, setSealed] = useState<SealedComputeEnvelope | null>(null);
  const [payloadPreview, setPayloadPreview] = useState<string>('');
  const [verdict, setVerdict] = useState<VerifyResponse | null>(null);
  const [receiptCheck, setReceiptCheck] = useState<{ valid: boolean; reason?: string } | null>(null);
  const [receiptApi, setReceiptApi] = useState<{ valid: boolean; reason?: string } | null>(null);
  const [busy, setBusy] = useState<'key' | 'seal' | 'verify' | 'replay' | 'tamper' | 'receipt' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shamir, setShamir] = useState<ShamirLab | null>(null);

  useEffect(() => {
    setBusy('key');
    fetchJson<EnclaveKeyResponse>('/api/v1/confidential/key')
      .then((result) => {
        if (result.body.enclave) setKeyInfo(result.body);
        else setKeyError(result.body.error?.message ?? 'Unable to load the enclave key.');
      })
      .catch((cause) => setKeyError(cause instanceof Error ? cause.message : 'Unable to load the enclave key.'))
      .finally(() => setBusy(null));
  }, []);

  const sealedJson = useMemo(() => (sealed ? JSON.stringify(sealed, null, 2) : ''), [sealed]);
  const receiptJson = useMemo(
    () => (verdict?.receipt ? JSON.stringify(verdict.receipt, null, 2) : ''),
    [verdict],
  );

  async function seal() {
    if (!keyInfo) return;
    setBusy('seal');
    setError(null);
    setVerdict(null);
    setReceiptCheck(null);
    setReceiptApi(null);
    try {
      const numeric = BigInt(value);
      const bound = createPedersenCommitment(numeric);
      const payload = {
        operation: 'predicate',
        claim: 'age',
        value,
        threshold,
        operator,
        commitment: bound.commitment,
        blinding: bound.blinding,
      };
      const next = await sealConfidentialPayload({
        payload,
        recipientPublicKeyJwk: keyInfo.enclave.publicKeyJwk,
        context: keyInfo.enclave.acceptedContext,
        purpose: 'passport-predicate-demo',
        ttlSeconds: 300,
      });
      setSealed(next);
      setPayloadPreview(JSON.stringify(payload, null, 2));
      recordActivity({ kind: 'encryption', algorithm: next.algorithm, outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sealing failed.');
      recordActivity({ kind: 'encryption', algorithm: 'arcium-seal', outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  async function submit(authority: 'verify' | 'replay' | 'tamper', override?: SealedComputeEnvelope) {
    const candidate = override ?? sealed;
    if (!candidate) return;
    setBusy(authority);
    setError(null);
    setReceiptCheck(null);
    setReceiptApi(null);
    try {
      const result = await fetchJson<VerifyResponse>('/api/v1/confidential/verify', {
        method: 'POST',
        body: JSON.stringify({ sealed: candidate }),
      });
      if (result.body.error) {
        setError(result.body.error.message);
        setVerdict(null);
      } else {
        setVerdict(result.body);
        if (result.body.receipt) {
          const check = verifyExecutionReceipt(result.body.receipt as unknown, {
            expectedSigner: keyInfo?.enclave.signingPublicKey,
          });
          setReceiptCheck({ valid: check.valid, reason: check.reason });
        }
        recordActivity({
          kind: 'verification',
          algorithm: 'arcium-confidential',
          outcome: result.body.valid ? 'success' : 'failure',
          durationMs: result.body.verificationMs,
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Confidential verification failed.');
    } finally {
      setBusy(null);
    }
  }

  function tamperEnvelope() {
    if (!sealed) return;
    const tampered: SealedComputeEnvelope = {
      ...sealed,
      envelope: {
        ...sealed.envelope,
        ciphertext: sealed.envelope.ciphertext.slice(0, -4) + 'AAAA',
      },
    };
    setSealed(tampered);
    void submit('tamper', tampered);
  }

  async function verifyReceiptApi() {
    if (!verdict?.receipt) return;
    setBusy('receipt');
    setReceiptApi(null);
    setError(null);
    try {
      const result = await fetchJson<ReceiptVerifyResponse>('/api/v1/confidential/receipt/verify', {
        method: 'POST',
        body: JSON.stringify({ receipt: verdict.receipt }),
      });
      if (result.body.error) {
        setError(result.body.error.message);
      } else {
        setReceiptApi({ valid: result.body.valid === true, reason: result.body.reason });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Receipt verification failed.');
    } finally {
      setBusy(null);
    }
  }

  function runShamir() {
    const secret = generateKeyPair().privateKey;
    const split = splitConfidentialSecret(secret, 3, 5);
    const combined = combineConfidentialShares(split.shares.slice(0, 3));
    const insufficient = combineConfidentialShares(split.shares.slice(0, 2));
    setShamir({ secret, split, combined, insufficient });
  }

  function reset() {
    setValue('36');
    setThreshold('18');
    setOperator('gte');
    setSealed(null);
    setPayloadPreview('');
    setVerdict(null);
    setReceiptCheck(null);
    setError(null);
    setShamir(null);
    setReceiptApi(null);
  }

  const shares: ConfidentialShare[] = shamir?.split.shares ?? [];

  return (
    <div className="space-y-4">
      <Callout variant="warning" title="Arcium research track — local simulation">
        {ARCIUM_RESEARCH_DISCLAIMER} Sealed envelopes use ECIES to an enclave key, the enclave evaluates a threshold
        predicate in memory and signs an execution receipt. No witness is logged or persisted. Demo mode uses a public,
        deterministic enclave key, so the confidentiality claim is not real there.
      </Callout>

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-primary-strong" />
                <h2 className="text-sm font-semibold text-ink">Confidential enclave</h2>
              </div>
              {keyInfo ? (
                <Badge variant={keyInfo.enclave.mode === 'demo' ? 'warning' : 'implemented'} dot>
                  {keyInfo.enclave.mode === 'demo' ? 'Demo keys' : 'Configured'}
                </Badge>
              ) : (
                <Badge variant="neutral">Loading</Badge>
              )}
            </div>
            {keyError ? <Callout variant="danger" title="Enclave unavailable">{keyError}</Callout> : null}
            {keyInfo ? (
              <div className="mt-3 space-y-2">
                <Field label="Enclave id">
                  <Input readOnly value={keyInfo.enclave.id} className="mono text-[11px]" />
                </Field>
                <Field label="Receipt signer" hint="secp256k1">
                  <Input readOnly value={keyInfo.enclave.signingPublicKey} className="mono text-[11px]" />
                </Field>
                <Field label="P-256 envelope key (x)">
                  <Input readOnly value={String(keyInfo.enclave.publicKeyJwk.x ?? '')} className="mono text-[11px]" />
                </Field>
                <div className="grid gap-1 text-2xs text-faint">
                  <div className="flex justify-between"><span>Policy</span><span className="mono text-muted">{keyInfo.enclave.policyVersion}</span></div>
                  <div className="flex justify-between"><span>Max plaintext</span><span className="mono text-muted">{keyInfo.enclave.maxPlaintextBytes} bytes</span></div>
                  <div className="flex justify-between"><span>Max TTL</span><span className="mono text-muted">{keyInfo.enclave.maxTtlSeconds}s</span></div>
                </div>
                {keyInfo.warnings?.map((warning) => (
                  <div key={warning} className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs text-faint">
                    {warning}
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-primary-strong" />
                <h2 className="text-sm font-semibold text-ink">Sealed predicate evaluation</h2>
              </div>
              <Badge variant="experimental">Research</Badge>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-muted">
              The predicate input and Pedersen opening are encrypted to the enclave. The response contains a verdict and
              a signed receipt, not the witness. Each envelope is single-use and expires quickly.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Field label="Claim value" hint="integer">
                <Input value={value} onChange={(event) => setValue(event.target.value.replace(/[^0-9]/g, ''))} className="mono" />
              </Field>
              <Field label="Threshold">
                <Input value={threshold} onChange={(event) => setThreshold(event.target.value.replace(/[^0-9]/g, ''))} className="mono" />
              </Field>
              <Field label="Operator">
                <Select value={operator} onChange={(event) => setOperator(event.target.value as 'gte' | 'lte')}>
                  <option value="gte">greater than or equal</option>
                  <option value="lte">less than or equal</option>
                </Select>
              </Field>
              <div className="flex items-end gap-2">
                <Button size="sm" variant="primary" onClick={seal} disabled={busy !== null || !keyInfo}>
                  {busy === 'seal' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                  Seal to enclave
                </Button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => submit('verify')} disabled={!sealed || busy !== null}>
                {busy === 'verify' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                Evaluate confidentially
              </Button>
              <Button size="sm" variant="ghost" onClick={() => submit('replay')} disabled={!sealed || busy !== null}>
                <RefreshCw className="h-3.5 w-3.5" /> Replay envelope
              </Button>
              <Button size="sm" variant="ghost" onClick={tamperEnvelope} disabled={!sealed || busy !== null}>
                <AlertTriangle className="h-3.5 w-3.5" /> Tamper ciphertext
              </Button>
            </div>
            {error ? <Callout variant="danger" title="Rejected">{error}</Callout> : null}
            {verdict ? (
              <div className="mt-3 space-y-2">
                <ResultBanner
                  valid={verdict.valid === true}
                  title={verdict.valid ? 'Predicate satisfied confidentially' : 'Predicate not satisfied'}
                  durationMs={verdict.verificationMs}
                  reason={verdict.receiptValid === false ? 'Receipt signature failed local verification.' : undefined}
                />
                <div className="rounded-lg border border-line bg-black/20 p-3 text-2xs text-muted">
                  <div className="flex justify-between gap-3">
                    <span>Ciphertext digest</span>
                    <span className="mono">{shortHex(verdict.confidential?.digest ?? '', 12, 8)}</span>
                  </div>
                  <div className="mt-1 flex justify-between gap-3">
                    <span>Session</span>
                    <span className="mono">{shortHex(verdict.confidential?.sessionId ?? '', 12, 8)}</span>
                  </div>
                  <div className="mt-1 flex justify-between gap-3">
                    <span>Receipt signature</span>
                    <span className="inline-flex items-center gap-1">
                      {receiptCheck?.valid ? (
                        <><CheckCircle2 className="h-3 w-3 text-success" /> valid</>
                      ) : (
                        <><XCircle className="h-3 w-3 text-danger" /> {receiptCheck?.reason ?? 'not checked'}</>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3"><ResultBanner valid={null} /></div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Split className="h-4 w-4 text-primary-strong" />
                <h2 className="text-sm font-semibold text-ink">Threshold share lab</h2>
              </div>
              <Badge variant="experimental">3-of-5</Badge>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-muted">
              Splits a randomly generated scalar with Feldman VSS commitments. Any three shares reconstruct it; two do
              not. All shares stay in this browser. This models MPC witness sharing, not an Arcium ceremony.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={runShamir}>
                <Cpu className="h-3.5 w-3.5" /> Run split
              </Button>
              {shamir ? (
                <Button size="sm" variant="ghost" onClick={() => setShamir(null)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Clear
                </Button>
              ) : null}
            </div>
            {shamir ? (
              <div className="mt-3 space-y-2 text-2xs">
                <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5">
                  <span className="text-faint">Combined with 3 shares: </span>
                  <span className={shamir.combined.valid ? 'text-success' : 'text-danger'}>
                    {shamir.combined.valid ? 'reconstructed' : 'failed'}
                  </span>
                  <span className="mono ml-2 text-muted">{shortHex(shamir.combined.secret ?? '', 10, 6)}</span>
                </div>
                <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5">
                  <span className="text-faint">Combined with 2 shares: </span>
                  <span className="text-warning">{shamir.insufficient.reason ?? 'unexpected success'}</span>
                </div>
                <div className="max-h-40 overflow-auto rounded-md border border-line bg-black/20 p-2">
                  {shares.map((share) => (
                    <div key={share.index} className="flex justify-between gap-2">
                      <span className="text-faint">share {share.index}</span>
                      <span className="mono text-muted">{shortHex(share.value, 10, 6)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Sealed envelope</h2>
              <Badge variant="neutral">Ciphertext only</Badge>
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              The witness is encrypted with ECIES to the enclave public key. The policy binds context, expiry and
              single-use enforcement; the digest binds the ciphertext.
            </p>
            <div className="mt-2">
              <CodeBlock
                title="sealed-envelope.json"
                code={sealedJson || '// Seal a predicate input to inspect the envelope.'}
                maxHeight={320}
              />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Execution receipt</h2>
              <Badge variant="neutral">Signed</Badge>
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              The enclave signs the verdict, session and ciphertext digest. Receipts contain no witness values and can be
              verified independently with the enclave signer key.
            </p>
            <div className="mt-2">
              <CodeBlock
                title="receipt.json"
                code={receiptJson || '// Evaluate the sealed predicate to obtain a signed receipt.'}
                maxHeight={320}
              />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={verifyReceiptApi} disabled={!verdict?.receipt || busy !== null}>
                {busy === 'receipt' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                Verify receipt via API
              </Button>
              {receiptApi ? (
                <span className={`inline-flex items-center gap-1 text-2xs ${receiptApi.valid ? 'text-success' : 'text-danger'}`}>
                  {receiptApi.valid ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {receiptApi.valid ? 'accepted' : receiptApi.reason ?? 'rejected'}
                </span>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <h2 className="text-sm font-semibold text-ink">Plaintext payload (client-only)</h2>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              Shown only for inspection. This JSON is inside the ciphertext, never sent as a request field. The demo
              includes the Pedersen opening so the enclave can bind the verdict to the committed claim.
            </p>
            <div className="mt-2">
              <CodeBlock title="payload.json — private" code={payloadPreview || '// Appears after sealing.'} maxHeight={220} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={reset}>
              <RefreshCw className="h-3.5 w-3.5" /> Reset lab
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
