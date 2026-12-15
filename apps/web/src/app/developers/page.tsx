import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Braces, Code2, Terminal } from 'lucide-react';
import { apiEndpoints } from '@/content/api';
import { errorCodes } from '@/content/protocol';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { Card, CardBody } from '@/components/ui/Card';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Developers',
  description:
    'Integrate RivicQ Protocol verification: protocol core, TypeScript SDK, versioned HTTP API, error taxonomy and production caveats.',
};

const generateExample = `import {
  createKnowledgeProof,
  createRangeProof,
  generateKeyPair,
} from '@rivicq/protocol-core';

const { privateKey, publicKey } = generateKeyPair();

const proof = createKnowledgeProof(
  privateKey,
  'order-4821/approved',
);

const range = createRangeProof({
  value: '42',
  bits: 8,
  context: 'amount-band/demo',
});

// Send only { publicKey, message, proof } or { proof }
// to a verifier. Never send the private key or range value.`;

const verifyExample = `import { RivicQClient } from '@rivicq/protocol-sdk';

const client = new RivicQClient({
  baseUrl: 'https://protocol.rivicq.com',
  timeoutMs: 10_000,
});

const result = await client.verifyKnowledge(
  publicKey,
  'order-4821/approved',
  proof,
);

if (!result.valid) {
  throw new Error(\`Rejected: \${result.reason ?? 'unknown'}\`);
}
console.log(result.requestId, result.verificationMs);`;

const curlExample = `curl -s -X POST "https://protocol.rivicq.com/api/v1/verify/knowledge" \\
  -H "content-type: application/json" \\
  -d '{
    "publicKey": "0x02...",
    "message": "order-4821/approved",
    "proof": { "algorithm": "schnorr-secp256k1-sha256", "version": 1, "...": "..." }
  }'`;

export default function DevelopersPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Terminal className="h-3.5 w-3.5" /> Developer portal
          </>
        }
        badge={<Badge variant="warning">Pre-1.0 API</Badge>}
        title="Build on a verifier you can reason about"
        description="A small surface: generate artifacts locally, verify them over a versioned API, and integrate with a typed SDK. Every response carries a requestId and engine version."
        actions={
          <Link
            href="/playground"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Open API playground <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <Callout variant="warning" title="Know what you are integrating">
          v0.2.0-pilot.1 is a controlled pilot without an independent security audit. There is no API-key authentication and no tenant
          isolation. Do not expose these endpoints as an authorisation boundary, and do not use demo credential issuance for
          real identity decisions. Read the{' '}
          <Link href="/docs/KNOWN_LIMITATIONS" className="text-primary-strong underline underline-offset-2">
            limitations
          </Link>{' '}
          before wiring anything into production.
        </Callout>

        <Section title="Quick start" description="Two packages, one versioned HTTP surface.">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Code2 className="h-3.5 w-3.5 text-primary-strong" /> 1 · Generate locally
              </div>
              <CodeBlock title="generate.ts" code={generateExample} language="ts" maxHeight={330} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Braces className="h-3.5 w-3.5 text-primary-strong" /> 2 · Verify remotely
              </div>
              <CodeBlock title="verify.ts" code={verifyExample} language="ts" maxHeight={330} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardBody className="p-4">
                <div className="text-xs font-semibold text-ink">Package layout</div>
                <div className="mono mt-2 space-y-1 text-[10px] text-muted">
                  <div>packages/core → @rivicq/protocol-core</div>
                  <div>packages/sdk → @rivicq/protocol-sdk</div>
                  <div>apps/web → @rivicq/web</div>
                </div>
                <p className="mt-2 text-2xs leading-relaxed text-faint">Source available in this repository. npm publication is pending release approval.</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="p-4">
                <div className="text-xs font-semibold text-ink">Runtime requirements</div>
                <p className="mt-2 text-2xs leading-relaxed text-muted">
                  Node.js 20+ for the web service. ECIES requires WebCrypto (`crypto.subtle`); Node 20+, modern browsers and edge
                  runtimes that expose it are supported.
                </p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="p-4">
                <div className="text-xs font-semibold text-ink">Transport</div>
                <p className="mt-2 text-2xs leading-relaxed text-muted">
                  JSON over HTTPS. 96 KiB request limit. Token-bucket rate limit of 60 requests/minute per client in the current
                  process. Responses are `cache-control: no-store`.
                </p>
              </CardBody>
            </Card>
          </div>
        </Section>

        <Section title="HTTP API v1" description="All endpoints are under /api/v1. Core demo endpoints are public; eIDAS and TON can require an API key or OIDC token.">
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Path</th>
                  <th className="px-3 py-2.5">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {apiEndpoints.map((endpoint) => (
                  <tr key={endpoint.id} className="border-t border-line">
                    <td className="px-3 py-2.5">
                      <span className={`mono text-2xs font-semibold ${endpoint.method === 'GET' ? 'text-info' : 'text-primary-strong'}`}>{endpoint.method}</span>
                    </td>
                    <td className="mono px-3 py-2.5 text-[11px] text-ink">{endpoint.path}</td>
                    <td className="px-3 py-2.5 text-muted">{endpoint.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-3 text-2xs text-faint">
            <Link href="/docs/API_REFERENCE" className="text-primary-strong hover:underline underline-offset-2">
              Full API reference
            </Link>
            <Link href="/docs/SDK_GUIDE" className="text-primary-strong hover:underline underline-offset-2">
              SDK guide
            </Link>
            <Link href="/api" className="text-primary-strong hover:underline underline-offset-2">
              Endpoint summary page
            </Link>
          </div>
        </Section>

        <Section title="Error taxonomy" description="API errors use a stable JSON shape: { error: { code, message, requestId, details? } }.">
          <div className="grid gap-2 md:grid-cols-2">
            {errorCodes.map((entry) => (
              <div key={entry.code} className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface/60 px-3 py-2">
                <div>
                  <div className="mono text-[11px] text-ink">{entry.code}</div>
                  <div className="mt-0.5 text-2xs text-muted">{entry.meaning}</div>
                </div>
                <span className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] tabular text-faint">{entry.status}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Reference integration notes">
          <div className="grid gap-4 lg:grid-cols-2">
            <CodeBlock title="curl" code={curlExample} language="bash" maxHeight={230} />
            <div className="space-y-3">
              <Callout variant="info" title="Request IDs">
                Every response includes <span className="mono">x-request-id</span> and the JSON body includes a matching{' '}
                <span className="mono">requestId</span>. Log this identifier, never witness material.
              </Callout>
              <Callout variant="warning" title="API key option is reserved">
                The SDK accepts an <span className="mono">apiKey</span> and sends <span className="mono">x-api-key</span>, but this
                release does not verify API keys. Treat it as forward-compatible configuration, not access control.
              </Callout>
              <Callout variant="neutral" title="Verification semantics">
                A valid response means the artifact satisfies the named algorithm under its stated assumptions. It does not mean the
                underlying real-world claim is true. Bind statements to application context and check the algorithm identifier.
              </Callout>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
