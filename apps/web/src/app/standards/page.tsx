import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Blocks, Fingerprint, Landmark, Radio, ShieldCheck } from 'lucide-react';
import { BSI_DISCLAIMER, BSI_PROFILE, checkBsiPolicy } from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { Card, CardBody } from '@/components/ui/Card';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { PageHeader, Section } from '@/components/ui/PageHeader';
import { TonLookup } from '@/components/standards/TonLookup';
import { eidasConfig, tonConfig } from '@/lib/server/standards';

export const metadata: Metadata = {
  title: 'Standards & Web3 Interop',
  description:
    'DID support, eIDAS connector configuration, BSI TR-02102 algorithm mapping, and read-only TON/Notcoin observation in RivicQ Protocol.',
};

export const dynamic = 'force-dynamic';

function configState() {
  try {
    const eidas = eidasConfig();
    return { eidasConfigured: eidas.configured, eidasKey: eidas.hasApiKey, configError: null as string | null };
  } catch (error) {
    return { eidasConfigured: false, eidasKey: false, configError: error instanceof Error ? error.message : 'Invalid configuration.' };
  }
}

function tonState() {
  try {
    const ton = tonConfig();
    return { notcoinConfigured: Boolean(ton.notcoinJettonMaster), publicEndpoint: ton.endpoint === 'https://toncenter.com/api/v3' };
  } catch {
    return { notcoinConfigured: false, publicEndpoint: false };
  }
}

const bsiAlgorithms = [
  { algorithm: 'AES-256-GCM', keyBits: 256 },
  { algorithm: 'HKDF-SHA-256' },
  { algorithm: 'SHA-256' },
  { algorithm: 'ecdsa-p256' },
  { algorithm: 'schnorr-secp256k1-sha256' },
  { algorithm: 'pedersen-secp256k1' },
];

const bsi = checkBsiPolicy(bsiAlgorithms);
const { eidasConfigured, eidasKey, configError } = configState();
const ton = tonState();

const didExample = `import { generateKeyPair, keyPairToDidKey, createDidKeyDocument } from '@rivicq/protocol-core';

const holder = generateKeyPair();
const did = keyPairToDidKey(holder.publicKey);
// did:key:z...
const document = createDidKeyDocument(holder.publicKey);`;

const eidasExample = `# External QTSP / validation service only — RivicQ does not certify eIDAS.
RIVICQ_EIDAS_VALIDATION_URL=https://qtsp.example.com/api
RIVICQ_EIDAS_API_KEY=...
# Optional, 1000–30000 ms
RIVICQ_EIDAS_TIMEOUT_MS=10000`;

const eidasRequest = `curl -X POST https://protocol.rivicq.com/api/v1/standards/eidas/validate \\
  -H 'content-type: application/json' \\
  -d '{
    "format": "xades",
    "document": "<base64>",
    "signature": "<base64>",
    "chain": ["<base64 certificate>"]
  }'`;

const tonExample = `curl 'https://protocol.rivicq.com/api/v1/web3/ton/account?address=EQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N'`;

export default function StandardsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Blocks className="h-3.5 w-3.5" /> Standards &amp; Web3 interop
          </>
        }
        badge={<Badge variant="experimental">Interop preview</Badge>}
        title="Standards wiring without inflated claims"
        description="DIDs are implemented in the protocol core. eIDAS runs through a configurable external QTSP connector. BSI TR-02102 is mapped as algorithm guidance. TON and Notcoin are read-only observations."
        actions={
          <Link
            href="/docs/STANDARDS_INTEGRATION"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Standards integration guide
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
                  <Fingerprint className="h-3.5 w-3.5" /> Identity
                </div>
                <Badge variant="implemented">Implemented</Badge>
              </div>
              <div className="mt-2 text-sm font-semibold text-ink">did:key · secp256k1</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">
                Credentials carry a holder DID that must resolve to the holder key. did:web documents can be constructed for hosting.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
                  <Landmark className="h-3.5 w-3.5" /> eIDAS
                </div>
                <Badge variant={eidasConfigured ? 'experimental' : 'planned'}>
                  {eidasConfigured ? 'Configured' : 'Unconfigured'}
                </Badge>
              </div>
              <div className="mt-2 text-sm font-semibold text-ink">External QTSP proxy</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">
                Requests are forwarded to your validation service. API key {eidasKey ? 'configured' : 'not configured'}.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
                  <ShieldCheck className="h-3.5 w-3.5" /> BSI
                </div>
                <Badge variant={bsi.compliant ? 'info' : 'warning'}>Mapping</Badge>
              </div>
              <div className="mt-2 text-sm font-semibold text-ink">TR-02102 guidance</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">
                {bsi.findings.filter((entry) => entry.status === 'warning').length} warning(s),{' '}
                {bsi.findings.filter((entry) => entry.status === 'forbidden' || entry.status === 'unknown').length} blocking finding(s).
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
                  <Radio className="h-3.5 w-3.5" /> TON
                </div>
                <Badge variant="experimental">Read-only</Badge>
              </div>
              <div className="mt-2 text-sm font-semibold text-ink">Account &amp; Notcoin</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">
                {ton.notcoinConfigured ? 'Notcoin jetton configured.' : 'Notcoin jetton not configured.'}{' '}
                {ton.publicEndpoint ? 'Using the public Toncenter endpoint.' : 'Using a custom TON endpoint.'}
              </p>
            </CardBody>
          </Card>
        </div>

        <Callout variant="warning" title="What this page does not claim">
          This is not eIDAS certification, BSI approval, qualified-signature validation, or TON ownership proof. eIDAS
          results come only from the external service you configure. BSI TR-02102 is algorithm guidance, not a DID
          standard. TON data is public ledger observation and cannot authorise funds or entitlements on its own.
        </Callout>

        {configError ? (
          <Callout variant="danger" title="Configuration error">
            {configError}
          </Callout>
        ) : null}

        <Section
          title="Decentralised identifiers"
          description="did:key is derived directly from the secp256k1 holder key using the secp256k1-pub multicodec and base58btc multibase. Credential signatures bind the DID."
        >
          <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
            <CodeBlock code={didExample} title="core · did" language="ts" />
            <div className="space-y-3">
              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                    <tr>
                      <th className="px-3 py-2.5">Capability</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted">
                    <tr className="border-t border-line">
                      <td className="px-3 py-2.5 text-ink">did:key parse / derive / resolve</td>
                      <td className="px-3 py-2.5"><Badge variant="implemented">Implemented</Badge></td>
                    </tr>
                    <tr className="border-t border-line">
                      <td className="px-3 py-2.5 text-ink">DID document construction</td>
                      <td className="px-3 py-2.5"><Badge variant="implemented">Implemented</Badge></td>
                    </tr>
                    <tr className="border-t border-line">
                      <td className="px-3 py-2.5 text-ink">Credential holder DID binding</td>
                      <td className="px-3 py-2.5"><Badge variant="implemented">Implemented</Badge></td>
                    </tr>
                    <tr className="border-t border-line">
                      <td className="px-3 py-2.5 text-ink">DID resolution over HTTP / did:web hosting</td>
                      <td className="px-3 py-2.5"><Badge variant="planned">Not included</Badge></td>
                    </tr>
                    <tr className="border-t border-line">
                      <td className="px-3 py-2.5 text-ink">DID registries, revocation, wallets</td>
                      <td className="px-3 py-2.5"><Badge variant="planned">Not included</Badge></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-2xs leading-relaxed text-faint">
                did:web support builds documents from a hostname and key. Serving those documents at the correct
                well-known URL is a deployment responsibility.
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="eIDAS connector"
          description="The platform does not implement eIDAS trust-list validation itself. It forwards structured artifacts to a qualified validation service you operate or contract."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <CodeBlock code={eidasExample} title="environment" language="bash" maxHeight={220} />
              <div className="rounded-xl border border-line bg-surface/70 p-4 text-2xs leading-relaxed text-muted">
                <div className="text-xs font-semibold text-ink">Honest integration boundary</div>
                <ul className="mt-2 space-y-1.5 pl-4 list-disc">
                  <li>Requires a QTSP or validation API, credentials and trust anchors supplied by you.</li>
                  <li>Response is marked external; accepted means the upstream returned HTTP 2xx, not that RivicQ validated a signature.</li>
                  <li>No certificate chain parsing, trust-list download, revocation check or qualified-status decision is performed locally.</li>
                  <li>Until configured, the route returns 503 EIDAS_NOT_CONFIGURED.</li>
                </ul>
              </div>
            </div>
            <CodeBlock code={eidasRequest} title="POST /api/v1/standards/eidas/validate" language="bash" maxHeight={320} />
          </div>
        </Section>

        <Section
          title="BSI TR-02102 algorithm mapping"
          description="The checker is a transparent policy table for algorithm selection. It does not certify products or replace the official BSI document."
        >
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="px-3 py-2.5">Algorithm in protocol</th>
                  <th className="px-3 py-2.5">Mapped status</th>
                  <th className="px-3 py-2.5">Rationale</th>
                </tr>
              </thead>
              <tbody className="text-muted">
                {bsi.findings.map((entry) => (
                  <tr key={entry.algorithm} className="border-t border-line">
                    <td className="px-3 py-2.5 font-mono text-ink">{entry.algorithm}</td>
                    <td className="px-3 py-2.5">
                      <Badge
                        variant={
                          entry.status === 'recommended'
                            ? 'implemented'
                            : entry.status === 'acceptable'
                              ? 'info'
                              : entry.status === 'warning'
                                ? 'warning'
                                : 'danger'
                        }
                      >
                        {entry.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-2xs leading-relaxed">{entry.reason}</td>
                  </tr>
                ))}
                <tr className="border-t border-line">
                  <td className="px-3 py-2.5 font-mono text-ink">poseidon-bn254</td>
                  <td className="px-3 py-2.5"><Badge variant="warning">Not mapped</Badge></td>
                  <td className="px-3 py-2.5 text-2xs leading-relaxed">
                    ZK-friendly hash outside the TR-02102 algorithm table; do not present this as BSI-approved.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-col gap-2 text-2xs text-faint sm:flex-row sm:items-center sm:justify-between">
            <span>{BSI_PROFILE}</span>
            <span>API: POST /api/v1/standards/bsi/check</span>
          </div>
          <p className="text-2xs leading-relaxed text-faint">{BSI_DISCLAIMER}</p>
        </Section>

        <Section
          title="TON & Notcoin — read-only observation"
          description="Address parsing and checksum validation run locally. Account state and optional Notcoin jetton balances are read from a public TON API; no transaction, payment, custody or ownership proof is implemented."
        >
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <TonLookup />
            <div className="space-y-3">
              <CodeBlock code={tonExample} title="GET /api/v1/web3/ton/account" language="bash" maxHeight={180} />
              <div className="rounded-xl border border-line bg-surface/70 p-4 text-2xs leading-relaxed text-muted">
                <div className="text-xs font-semibold text-ink">Configuration</div>
                <ul className="mt-2 space-y-1.5 pl-4 list-disc">
                  <li>RIVICQ_TON_API_URL — optional; defaults to Toncenter v3.</li>
                  <li>RIVICQ_TON_API_KEY — optional; raises public API limits.</li>
                  <li>RIVICQ_NOTCOIN_JETTON_MASTER — required for Notcoin balance checks.</li>
                </ul>
                <p className="mt-2">
                  TON Connect signature verification and Notcoin claim flows are not implemented. A balance observation
                  must never be treated as proof of wallet control.
                </p>
              </div>
            </div>
          </div>
        </Section>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface/60 px-4 py-3 text-xs text-muted">
          <span className="text-ink">Machine-readable status</span>
          <code className="mono rounded border border-line bg-black/30 px-2 py-0.5 text-2xs">GET /api/v1/standards</code>
          <span className="text-faint">Returns DID methods, eIDAS configuration state, BSI profile and TON options.</span>
          <Link href="/docs/STANDARDS_INTEGRATION" className="ml-auto inline-flex items-center gap-1 text-primary-strong hover:underline">
            Read the guide <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
