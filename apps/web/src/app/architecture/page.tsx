import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Layers, ShieldCheck, Workflow } from 'lucide-react';
import { ArchitectureExplorer } from '@/components/architecture/ArchitectureExplorer';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader, Section } from '@/components/ui/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';

export const metadata: Metadata = {
  title: 'Architecture',
  description:
    'Interactive architecture explorer for the RivicQ Protocol: proof generation, verification, primitives, Merkle trees, identity, privacy, privacy passports, confidential compute, integration and deployment.',
};

const layers = [
  {
    title: 'Application layer',
    tech: 'Next.js 16',
    detail: 'Dashboard, Proof Studio, Merkle, identity, Privacy Passport and Confidential Lab workbenches, developer portal and documentation.',
  },
  {
    title: 'Protocol engine',
    tech: '@rivicq/protocol-core',
    detail: 'Pure TypeScript primitives, proof builders, strict verifiers, leveled privacy passports and a research sealed-envelope simulation. No network dependencies in cryptographic paths.',
  },
  {
    title: 'Verification service',
    tech: '/api/v1',
    detail: 'Schema-validated, rate-limited HTTP verification plus passport and confidential routes. Stateless except for a per-instance sealed-envelope replay cache; artifacts are not persisted.',
  },
  {
    title: 'Integration surface',
    tech: '@rivicq/protocol-sdk',
    detail: 'Typed client for verification, Merkle, credentials, privacy passports and confidential key/seal/receipt flows. Source-only until npm publication is approved.',
  },
];

export default function ArchitecturePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Layers className="h-3.5 w-3.5" /> Architecture
          </>
        }
        badge={<Badge variant="brand">12 views</Badge>}
        title="How the protocol actually works"
        description="Every view below reflects this repository, not a future-state deck. Nodes are explicitly labelled implemented, experimental or planned. Select a component to inspect its technology and semantics."
        actions={
          <Link
            href="/docs/PROTOCOL_ARCHITECTURE"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Written architecture <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <ArchitectureExplorer />

        <Section
          title="Layer responsibilities"
          description="The boundary that matters most is the witness boundary: generation happens locally, verification happens independently."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {layers.map((layer) => (
              <Card key={layer.title}>
                <CardBody className="space-y-2 p-4">
                  <div className="text-xs font-semibold text-ink">{layer.title}</div>
                  <div className="mono text-[10px] text-primary-strong">{layer.tech}</div>
                  <p className="text-2xs leading-relaxed text-muted">{layer.detail}</p>
                </CardBody>
              </Card>
            ))}
          </div>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Callout variant="info" title="What “implemented” means here">
            Implemented means code exists in this repository, is invoked by the product or API, and has automated positive and
            negative tests. It does not mean audited, certified, or production-hardened.
          </Callout>
          <Callout variant="warning" title="What is deliberately absent">
            Groth16, post-quantum constructions, on-chain verification, production issuer key management and the Arcium network,
            MPC cluster or hardware attestation are not implemented. They appear only as planned, external or research-simulation
            labels.
          </Callout>
        </div>

        <Section title="Continue" description="Trace a claim from statement to independent verdict.">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { href: '/studio', icon: Workflow, title: 'Proof Studio', detail: 'Generate Schnorr, range and commitment artifacts locally, then verify them.' },
              { href: '/security', icon: ShieldCheck, title: 'Security & Trust', detail: 'Read the assumptions, threat model summary and known limitations.' },
              { href: '/docs/PROOF_LIFECYCLE', icon: Layers, title: 'Proof lifecycle', detail: 'What happens to witness data at each stage, and what never leaves the browser.' },
            ].map((item) => (
              <Link key={item.href} href={item.href} className="group rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/35">
                <div className="flex items-center justify-between">
                  <item.icon className="h-4 w-4 text-primary-strong" />
                  <ArrowRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <div className="mt-3 text-sm font-medium text-ink">{item.title}</div>
                <p className="mt-1 text-2xs leading-relaxed text-muted">{item.detail}</p>
              </Link>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
