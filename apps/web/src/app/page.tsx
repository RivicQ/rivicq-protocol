import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Braces,
  Fingerprint,
  GitBranch,
  KeyRound,
  Layers,
  LockKeyhole,
  Network,
  ScanSearch,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import { algorithms, integrationStatus, notices, primitives, releaseNotes, workflows } from '@/content/protocol';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Section, Stat } from '@/components/ui/PageHeader';
import { HealthCheck } from '@/components/dashboard/HealthCheck';
import { SessionActivity } from '@/components/dashboard/SessionActivity';

const statusVariant = {
  implemented: 'implemented',
  experimental: 'experimental',
  planned: 'planned',
} as const;

const explore = [
  { href: '/architecture', label: 'Architecture', icon: Layers, detail: '10 interactive lifecycle and trust views' },
  { href: '/studio', label: 'Proof Studio', icon: Workflow, detail: 'Generate and verify real artifacts' },
  { href: '/explorer', label: 'Verification', icon: ScanSearch, detail: 'Independent artifact verification' },
  { href: '/merkle', label: 'Merkle & Commitments', icon: GitBranch, detail: 'Inclusion, roots, tamper tests' },
  { href: '/identity', label: 'Identity', icon: Fingerprint, detail: 'Selective disclosure with caveats' },
  { href: '/standards', label: 'Standards & Web3', icon: Network, detail: 'DID, eIDAS, BSI, TON observations' },
  { href: '/developers', label: 'Developers', icon: Terminal, detail: 'SDK, errors, integration' },
  { href: '/playground', label: 'API Playground', icon: Braces, detail: 'Live versioned endpoints' },
  { href: '/docs', label: 'Documentation', icon: BookOpen, detail: 'Protocol, security, deployment' },
  { href: '/security', label: 'Security & Trust', icon: ShieldCheck, detail: 'Assumptions and limitations' },
  { href: '/demo', label: 'Guided Demo', icon: Boxes, detail: 'Guided, no registration' },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-4 pt-10">
      <section className="grid items-start gap-8 lg:grid-cols-[1.55fr_1fr]">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-surface/60 p-7 sm:p-9">
          <div className="pointer-events-none absolute inset-0 grid-overlay opacity-40" aria-hidden="true" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand" dot>RivicQ Protocol</Badge>
              <Badge variant="neutral">v0.1.0 · Release Candidate</Badge>
              <Badge variant="warning">No external audit yet</Badge>
            </div>
            <h1 className="mt-5 max-w-2xl text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[44px]">
              Verify without <span className="text-primary-strong">over-disclosing.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
              RivicQ Protocol is privacy-preserving verification infrastructure: real zero-knowledge proof
              workflows, cryptographic commitments, Poseidon Merkle proofs, selective-disclosure credentials, and a
              versioned verification API — built to show precisely what is proven, what is assumed, and what is not.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/studio" variant="primary" size="lg" trailing={<ArrowRight />}>
                Open Proof Studio
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" size="lg" trailing={<ArrowUpRight />}>
                Try the Playground
              </ButtonLink>
              <Link href="/security" className="ml-1 text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
                Read the trust model
              </Link>
              <Link href="/docs/ZKP_CORE_IDEA" className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline">
                Zero-knowledge in one minute →
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Proof systems" value="2" hint="Shipped + independently verifiable" tone="success" />
              <Stat label="Targeted audits" value="0" hint="External review not complete" tone="warning" />
              <Stat label="API" value="v1" hint="Versioned verification surface" tone="brand" />
              <Stat label="Witness custody" value="None" hint="Generated in your browser" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <HealthCheck />
          <Card>
            <CardHeader
              title="This deployment"
              description="Live status and scope, generated from real process checks."
            />
            <CardBody className="space-y-3 text-xs">
              <Row label="Proof generation" value="Client-side" />
              <Row label="Verification" value="API + in-browser engine" />
              <Row label="Credential issuer" value="Demo key (public)" tone="warning" />
              <Row label="Chain access" value="Read-only TON observation" />
              <Row label="Holder identity" value="did:key binding" />
              <Row label="Data persistence" value="None" />
              <div className="pt-1">
                <Callout variant="neutral">
                  There is no production usage, customer adoption, or performance benchmark data on this page. Session
                  counters below are local to your browser and clearly labelled.
                </Callout>
              </div>
            </CardBody>
          </Card>
        </div>
      </section>

      <div className="mt-12 space-y-12">
        <Section
          title="Available proof systems"
          description="Only implemented capabilities are presented as usable. Planned cryptography is labelled and cannot be selected."
          action={<Link href="/architecture" className="text-xs font-medium text-primary-strong hover:underline">View architecture →</Link>}
        >
          <div className="grid gap-3 md:grid-cols-3">
            {algorithms.filter((algorithm) => algorithm.id !== 'groth16').map((algorithm) => (
              <Card key={algorithm.id} className="transition-colors hover:border-line-strong">
                <CardBody>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary/[0.08]">
                      {algorithm.id === 'merkle' ? <GitBranch className="h-4 w-4 text-primary-strong" /> : algorithm.id === 'range' ? <Boxes className="h-4 w-4 text-primary-strong" /> : <KeyRound className="h-4 w-4 text-primary-strong" />}
                    </div>
                    <Badge variant={statusVariant[algorithm.status]}>{algorithm.status}</Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{algorithm.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{algorithm.detail}</p>
                  <div className="mt-3 border-t border-line pt-3 text-2xs leading-relaxed text-faint">
                    <span className="font-semibold uppercase tracking-[0.08em] text-faint">Assumption</span>
                    <p className="mt-1">{algorithm.assumption}</p>
                  </div>
                </CardBody>
              </Card>
            ))}
            <Card className="border-dashed opacity-80">
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.02]">
                    <LockKeyhole className="h-4 w-4 text-faint" />
                  </div>
                  <Badge variant="planned">planned</Badge>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-muted">Groth16 zk-SNARK</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-faint">
                  Not implemented. Requires audited circuits, a trusted-setup ceremony, and verifier key governance.
                  The repository does not ship circuits or proving keys.
                </p>
                <div className="mt-3 border-t border-line pt-3 text-2xs text-faint">
                  <Link href="/docs/PRODUCT_ROADMAP" className="text-primary-strong hover:underline">See roadmap →</Link>
                </div>
              </CardBody>
            </Card>
          </div>
        </Section>

        <Section
          title="Primitive matrix"
          description="Status reflects this repository, not a marketing tier. Experimental primitives are excluded from the proof surface."
        >
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-white/[0.02] text-2xs uppercase tracking-[0.08em] text-faint">
                    <th className="px-5 py-3 font-medium">Primitive</th>
                    <th className="px-5 py-3 font-medium">Target</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Used for</th>
                  </tr>
                </thead>
                <tbody>
                  {primitives.map((primitive) => (
                    <tr key={primitive.name} className="border-b border-line/60 last:border-0">
                      <td className="px-5 py-3 font-medium text-ink">{primitive.name}</td>
                      <td className="px-5 py-3 mono text-2xs text-muted">{primitive.target}</td>
                      <td className="px-5 py-3">
                        <Badge variant={primitive.status === 'implemented' ? 'implemented' : primitive.status === 'experimental' ? 'experimental' : 'planned'}>
                          {primitive.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-muted">{primitive.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </Section>

        <Section title="Example workflows" description="Each flow uses the real engine and synthetic inputs.">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {workflows.map((workflow) => (
              <Link
                key={workflow.title + workflow.href}
                href={workflow.href}
                className="group rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/40 hover:bg-surface"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="demo">{workflow.tag}</Badge>
                  <ArrowUpRight className="h-3.5 w-3.5 text-faint transition-colors group-hover:text-primary-strong" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-ink">{workflow.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{workflow.description}</p>
              </Link>
            ))}
          </div>
        </Section>

        <section className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
          <Card>
            <CardHeader
              title="Session activity"
              description="Only aggregate events; no witness data, values, or artifacts are stored."
              action={<Link href="/account" className="text-2xs text-primary-strong hover:underline">Account centre →</Link>}
            />
            <CardBody>
              <SessionActivity />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Integration status" description="What exists today versus what is planned." />
            <CardBody className="space-y-2.5">
              {integrationStatus.map((item) => (
                <div key={item.label} className="flex items-start justify-between gap-3 rounded-lg border border-line/70 bg-white/[0.012] px-3 py-2.5">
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

        <section className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
          <Card>
            <CardHeader title="Latest releases" description="Versioned, with the legacy prototype separated." />
            <CardBody className="space-y-4">
              {releaseNotes.map((release) => (
                <div key={release.version} className="relative border-l border-line pl-4">
                  <span className="absolute -left-[3px] top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink">v{release.version}</span>
                    <span className="text-2xs text-faint">{release.date}</span>
                    {release.version.startsWith('0.1') ? <Badge variant="brand">current</Badge> : <Badge variant="legacy">legacy</Badge>}
                  </div>
                  <div className="mt-1 text-xs font-medium text-muted">{release.title}</div>
                  <ul className="mt-2 space-y-1">
                    {release.points.map((point) => (
                      <li key={point} className="text-2xs leading-relaxed text-faint">— {point}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <Link href="/docs/RELEASE_NOTES" className="inline-flex items-center gap-1 text-2xs font-medium text-primary-strong hover:underline">
                Full release notes <ArrowRight className="h-3 w-3" />
              </Link>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Notices" description="Security and scope notices that materially affect use." />
            <CardBody className="space-y-2.5">
              {notices.map((notice) => (
                <Link key={notice.title} href={notice.href} className="block rounded-lg border border-line/70 bg-white/[0.012] px-3 py-2.5 transition-colors hover:border-line-strong">
                  <div className="flex items-center gap-2">
                    <span className={notice.tone === 'danger' ? 'h-1.5 w-1.5 rounded-full bg-danger' : notice.tone === 'warning' ? 'h-1.5 w-1.5 rounded-full bg-warning' : 'h-1.5 w-1.5 rounded-full bg-info'} />
                    <div className="text-xs font-medium text-ink">{notice.title}</div>
                  </div>
                  <p className="mt-1 pl-3.5 text-2xs leading-relaxed text-muted">{notice.detail}</p>
                </Link>
              ))}
            </CardBody>
          </Card>
        </section>

        <section>
          <Section title="Explore the platform" description="A unified application shell for every verification workflow.">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {explore.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-start gap-2.5 rounded-lg border border-line bg-surface/60 p-3 transition-colors hover:border-primary/35 hover:bg-surface"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
                    <span>
                      <span className="block text-xs font-medium text-ink">{item.label}</span>
                      <span className="mt-0.5 block text-2xs leading-relaxed text-faint">{item.detail}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </Section>
        </section>

        <Callout variant="warning" title="Scope of claims">
          A zero-knowledge proof demonstrates a formally defined statement under specific assumptions. It does not
          establish the truth of arbitrary real-world claims, the correctness of external data, or the security of an
          entire application. RivicQ v0.1.0 uses classical elliptic-curve cryptography and makes no post-quantum
          security claim. The demo issuer key is public. Nothing on this site constitutes a security certification or a
          production assurance statement.
        </Callout>
      </div>
    </div>
  );
}

function Row({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'warning' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/50 pb-2 last:border-0 last:pb-0">
      <span className="text-faint">{label}</span>
      <span className={tone === 'warning' ? 'font-medium text-warning' : 'font-medium text-ink'}>{value}</span>
    </div>
  );
}
