import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Boxes,
  Code2,
  Eye,
  FileCode2,
  Fingerprint,
  Gauge,
  GitBranch,
  KeyRound,
  Layers,
  LockKeyhole,
  Network,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import { algorithms, integrationStatus } from '@/content/protocol';
import { useCases } from '@/content/use-cases';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Section } from '@/components/ui/PageHeader';
import { HealthCheck } from '@/components/dashboard/HealthCheck';
import { SessionActivity } from '@/components/dashboard/SessionActivity';

const statusVariant = {
  implemented: 'implemented',
  experimental: 'experimental',
  planned: 'planned',
} as const;

const capabilities = [
  {
    href: '/passport',
    title: 'Privacy Passport',
    icon: BadgeCheck,
    status: 'PASS',
    statusNote: 'Demo issuers · L0–L3',
    detail: 'Leveled credentials with holder binding, selective disclosure, range predicates, multi-issuer quorum and sealed claims.',
  },
  {
    href: '/credentials',
    title: 'Verifiable Credentials',
    icon: KeyRound,
    status: 'PARTIAL',
    statusNote: 'Demo issuer · no revocation',
    detail: 'Issue session-wallet credentials from realistic templates and inspect the signed public document.',
  },
  {
    href: '/disclosure',
    title: 'Selective Disclosure',
    icon: Eye,
    status: 'PASS',
    statusNote: 'Demo issuer',
    detail: 'Preview what the verifier learns, disclose only chosen claims and reject tampering via nonce-bound proofs.',
  },
  {
    href: '/studio',
    title: 'Zero-Knowledge Proofs',
    icon: Workflow,
    status: 'PASS',
    statusNote: 'Schnorr · CDS94 range · Merkle',
    detail: 'Generate real artifacts in the browser, verify locally and independently through the versioned API.',
  },
  {
    href: '/confidential',
    title: 'Confidential Computing',
    icon: LockKeyhole,
    status: 'PARTIAL',
    statusNote: 'Research simulation only',
    detail: 'Local sealed-envelope and execution-receipt simulation. This is not Arcium network execution or HSM-backed isolation.',
  },
  {
    href: '/standards',
    title: 'Standards & Web3',
    icon: Network,
    status: 'PARTIAL',
    statusNote: 'Research helpers',
    detail: 'DID binding, BSI/eIDAS-shaped validation helpers and read-only TON lookup with documented conformance gaps.',
  },
] as const;

const passportSteps = [
  'Choose scenario',
  'Configure claims',
  'Review disclosure',
  'Issue demo passport',
  'Select predicates',
  'Create presentation',
  'Verify with checks',
  'Inspect artifacts',
];

const capabilityBadge = {
  PASS: 'implemented',
  PARTIAL: 'warning',
  PLANNED: 'planned',
} as const;

const developerCode = `import { RivicQClient } from '@rivicq/protocol-sdk';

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

const trustBoundaries = [
  { title: 'No independent audit', detail: 'Automated tests and internal review only. Not production cryptography.', href: '/docs/PROTOCOL_AUDIT', status: 'NOT TESTED' },
  { title: 'Public demo issuer keys', detail: 'Anyone can mint demo credentials. Real issuer onboarding is planned.', href: '/docs/KNOWN_LIMITATIONS', status: 'PARTIAL' },
  { title: 'Session-only witnesses', detail: 'Holder keys, vaults and API keys are never persisted or logged by the app.', href: '/docs/SECURITY_MODEL', status: 'PASS' },
  { title: 'No post-quantum claim', detail: 'Classical elliptic-curve primitives today. PQ migration is a separate workstream.', href: '/docs/THREAT_MODEL', status: 'PARTIAL' },
] as const;

export default function HomePage() {
  return (
    <div className="pb-4">
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 grid-overlay opacity-50" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1280px] items-start gap-8 px-5 pb-12 pt-10 lg:grid-cols-[1.35fr_1fr] lg:pt-14">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand" dot>RivicQ Protocol</Badge>
              <Badge variant="neutral">v0.2.0-pilot.1 · Controlled Pilot</Badge>
              <Badge variant="warning">No independent audit yet</Badge>
            </div>
            <h1 className="mt-5 max-w-3xl text-[36px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-[50px]">
              Privacy infrastructure for the age of <span className="text-primary-strong">verification.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted">
              RivicQ Protocol delivers privacy-preserving verification, selective disclosure and confidential-computing workflows for the quantum era. Prove what matters, reveal only what is necessary, and inspect every assumption in the open.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/passport" variant="primary" size="lg" trailing={<ArrowRight />}>
                Explore Privacy Passport
              </ButtonLink>
              <ButtonLink href="/developers" variant="secondary" size="lg" trailing={<ArrowUpRight />}>
                Explore Developer API
              </ButtonLink>
              <Link href="/security" className="ml-1 text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
                Read the trust boundaries
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-2xs text-muted">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-success" /> Real cryptographic artifacts</span>
              <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-primary-strong" /> Explicit verifier checks</span>
              <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-3.5 w-3.5 text-primary-strong" /> Witnesses stay in the browser</span>
              <span className="inline-flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5 text-primary-strong" /> Reproducible benchmarks</span>
            </div>
          </div>

          <div className="space-y-3">
            <Card className="overflow-hidden">
              <CardHeader
                title="How verification flows"
                description="One holder device, one minimal presentation, one independent verifier."
                action={<Badge variant="demo">Interactive workbench</Badge>}
              />
              <CardBody>
                <div className="space-y-2" role="img" aria-label="Verification flow: holder device generates a selective presentation, verifier checks issuer, proofs, nonce and policy, and receives only minimal disclosed claims.">
                  <div className="rounded-lg border border-primary/30 bg-primary/[0.07] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xs font-semibold uppercase tracking-[0.1em] text-primary-strong">1 · Holder device</span>
                      <Fingerprint className="h-4 w-4 text-primary-strong" />
                    </div>
                    <p className="mt-1 text-xs text-ink">Private vault, attribute values and range witnesses remain local.</p>
                  </div>
                  <div className="flex justify-center text-faint" aria-hidden="true">↓</div>
                  <div className="rounded-lg border border-line-strong bg-black/20 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xs font-semibold uppercase tracking-[0.1em] text-muted">2 · Selective presentation</span>
                      <LockKeyhole className="h-4 w-4 text-muted" />
                    </div>
                    <p className="mt-1 text-xs text-ink">Selected claims, Merkle openings, range proofs, holder proof and verifier nonce.</p>
                  </div>
                  <div className="flex justify-center text-faint" aria-hidden="true">↓</div>
                  <div className="rounded-lg border border-success/30 bg-success/[0.06] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xs font-semibold uppercase tracking-[0.1em] text-success">3 · Independent verifier</span>
                      <ShieldCheck className="h-4 w-4 text-success" />
                    </div>
                    <p className="mt-1 text-xs text-ink">Checks signatures, issuer allowlist, proof binding, level policy and nonce before accepting.</p>
                  </div>
                </div>
                <ButtonLink href="/architecture" variant="outline" size="sm" className="mt-3 w-full" trailing={<ArrowRight />}>
                  Inspect the architecture
                </ButtonLink>
              </CardBody>
            </Card>
            <HealthCheck />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] space-y-12 px-5 pt-10">
        <Section
          title="Six capability surfaces"
          description="Every card links to a working prototype surface. Status labels describe this repository, not a certification."
          action={<Link href="/use-cases" className="text-xs font-medium text-primary-strong hover:underline">See seven use cases →</Link>}
        >
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {capabilities.map((capability) => {
              const Icon = capability.icon;
              return (
                <Link key={capability.href} href={capability.href} className="group rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/40 hover:bg-surface">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary/[0.08]">
                      <Icon className="h-4 w-4 text-primary-strong" />
                    </span>
                    <Badge variant={capabilityBadge[capability.status]} dot>{capability.status}</Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{capability.title}</h3>
                  <div className="mt-0.5 text-2xs text-faint">{capability.statusNote}</div>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{capability.detail}</p>
                  <div className="mt-3 inline-flex items-center gap-1 text-2xs font-medium text-primary-strong">
                    Open workflow <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </Section>

        <section className="grid gap-4 overflow-hidden rounded-2xl border border-primary/25 bg-surface/70 p-5 sm:p-7 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Badge variant="brand" dot>Flagship workflow</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-ink">Privacy Passport</h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
              A guided eight-step path from synthetic claims to an independently verified presentation. Every step tells you
              what the verifier learns, what stays hidden and which checks are authoritative.
            </p>
            <div className="mt-4 rounded-lg border border-warning/25 bg-warning/[0.04] px-3 py-2 text-2xs leading-relaxed text-muted">
              <span className="font-semibold text-warning">Pilot boundary:</span> demo issuer keys are public; the L3 sealed-claims
              reference uses a local simulation. No KYC, government identity, revocation, eIDAS or Arcium network assertion.
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href="/passport" variant="primary" size="md" trailing={<ArrowRight />}>Open Privacy Passport</ButtonLink>
              <ButtonLink href="/docs/PRIVACY_PASSPORT" variant="secondary" size="md">Read specification</ButtonLink>
            </div>
          </div>
          <ol className="grid gap-2 sm:grid-cols-2">
            {passportSteps.map((step, index) => (
              <li key={step} className="flex items-center gap-2.5 rounded-lg border border-line bg-black/20 px-3 py-2.5 text-xs text-muted">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">{index + 1}</span>
                <span className="font-medium text-ink">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <Section
          title="Built for real verification moments"
          description="Each workflow names the audience, the verifier, the disclosed minimum and the honest implementation status."
          action={<Link href="/use-cases" className="text-xs font-medium text-primary-strong hover:underline">Open all use cases →</Link>}
        >
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {useCases.slice(0, 6).map((useCase) => (
              <Link key={useCase.id} href={useCase.href} className="group flex flex-col rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/40">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-primary-strong">{useCase.audience}</div>
                    <h3 className="mt-1 text-sm font-semibold text-ink">{useCase.title}</h3>
                  </div>
                  <Badge variant={capabilityBadge[useCase.status]}>{useCase.status}</Badge>
                </div>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{useCase.problem}</p>
                <div className="mt-3 border-t border-line pt-2.5 text-2xs text-faint">
                  Reveals: <span className="text-muted">{useCase.revealed}</span>
                </div>
                <div className="mt-2 inline-flex items-center gap-1 text-2xs font-medium text-primary-strong">
                  {useCase.cta} <ArrowRight className="h-3 w-3" />
                </div>
              </Link>
            ))}
          </div>
        </Section>

        <section className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
          <Card>
            <CardHeader title="Developer ecosystem" description="Versioned API, typed SDK, guided demo and documentation that matches the code." action={<Badge variant="warning">Pre-1.0 API</Badge>} />
            <CardBody className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { href: '/playground', label: 'Proof Playground', detail: 'Generate and verify live API samples', icon: Code2 },
                  { href: '/api', label: 'API Reference', detail: '19 versioned v1 endpoints', icon: BookOpen },
                  { href: '/developers', label: 'Developer Portal', detail: 'SDK, errors, integration guide', icon: Terminal },
                  { href: '/docs', label: 'Documentation', detail: '21 protocol, security and deployment docs', icon: FileCode2 },
                  { href: '/benchmarks', label: 'Benchmarks', detail: 'Core and browser timings with method', icon: Gauge },
                  { href: '/architecture', label: 'Architecture', detail: 'Interactive system and trust views', icon: Layers },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href} className="flex items-start gap-2.5 rounded-lg border border-line bg-black/20 p-3 transition-colors hover:border-primary/35">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
                      <span>
                        <span className="block text-xs font-medium text-ink">{item.label}</span>
                        <span className="mt-0.5 block text-2xs leading-relaxed text-faint">{item.detail}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/playground" size="sm" variant="primary" trailing={<ArrowUpRight />}>Try the API Playground</ButtonLink>
                <ButtonLink href="/docs/SDK_GUIDE" size="sm" variant="secondary">SDK guide</ButtonLink>
              </div>
            </CardBody>
          </Card>
          <CodeBlock title="verify.ts — real SDK surface" code={developerCode} maxHeight={360} />
        </section>

        <Section
          title="Trust is a boundary, not a badge"
          description="Security controls, known gaps and evidence status are part of the product surface."
          action={<Link href="/security" className="text-xs font-medium text-primary-strong hover:underline">Open Security & Trust →</Link>}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {trustBoundaries.map((boundary) => (
              <Link key={boundary.title} href={boundary.href} className="rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/40">
                <div className="flex items-center justify-between gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary-strong" />
                  <Badge variant={boundary.status === 'PASS' ? 'implemented' : boundary.status === 'NOT TESTED' ? 'planned' : 'warning'}>{boundary.status}</Badge>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-ink">{boundary.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{boundary.detail}</p>
              </Link>
            ))}
          </div>
          <Callout variant="warning" title="Scope of claims" className="mt-4">
            A zero-knowledge proof demonstrates a formally defined statement under specific assumptions. It does not establish
            the truth of arbitrary real-world claims, the correctness of external data or the security of an entire application.
            RivicQ v0.2.0-pilot.1 uses classical elliptic-curve cryptography and makes no post-quantum security claim. Demo
            issuer keys are public. Nothing on this site is a compliance certification or production assurance statement.
          </Callout>
        </Section>

        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader
              title="Live status & session activity"
              description="Process health is read live. Session counters are browser-local aggregates with no witness data."
              action={<Link href="/account" className="text-2xs text-primary-strong hover:underline">Account centre →</Link>}
            />
            <CardBody>
              <SessionActivity />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Integration status" description="What exists today versus what remains planned or blocked." />
            <CardBody className="space-y-2.5">
              {integrationStatus.map((item) => (
                <div key={item.label} className="flex items-start justify-between gap-3 rounded-lg border border-line/70 bg-black/20 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-medium text-ink">{item.label}</div>
                    <div className="mt-0.5 text-2xs leading-relaxed text-muted">{item.detail}</div>
                  </div>
                  <Badge variant={item.tone}>{item.status}</Badge>
                </div>
              ))}
            </CardBody>
          </Card>
        </section>

        <Section title="Implemented proof systems" description="Only implemented or explicitly experimental capabilities are selectable. Planned circuits are labelled as planned.">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {algorithms.map((algorithm) => (
              <Card key={algorithm.id}>
                <CardBody>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/[0.08]">
                      {algorithm.id === 'merkle' ? <GitBranch className="h-4 w-4 text-primary-strong" /> : algorithm.id === 'range' ? <Boxes className="h-4 w-4 text-primary-strong" /> : algorithm.id === 'groth16' ? <LockKeyhole className="h-4 w-4 text-faint" /> : <KeyRound className="h-4 w-4 text-primary-strong" />}
                    </span>
                    <Badge variant={statusVariant[algorithm.status]}>{algorithm.status === 'planned' ? 'PLANNED' : algorithm.status === 'implemented' ? 'PASS' : 'PARTIAL'}</Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{algorithm.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{algorithm.detail}</p>
                  <div className="mt-3 border-t border-line pt-2.5 text-2xs leading-relaxed text-faint">
                    <span className="font-semibold uppercase tracking-[0.08em]">Assumption</span>
                    <p className="mt-1">{algorithm.assumption}</p>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
