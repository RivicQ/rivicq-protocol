import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Boxes,
  Braces,
  Check,
  CircuitBoard,
  Code2,
  Eye,
  FileCheck2,
  Fingerprint,
  GitBranch,
  KeyRound,
  Layers,
  LockKeyhole,
  Network,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
} from 'lucide-react';
import { PASSPORT_LEVEL_POLICIES } from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Reveal } from '@/components/home/Reveal';
import { PrivacyFlow } from '@/components/home/PrivacyFlow';
import { PrivacyComparison } from '@/components/home/PrivacyComparison';
import { HowItWorksMap } from '@/components/home/HowItWorksMap';
import { UseCaseExplorer } from '@/components/home/UseCaseExplorer';
import { PassportLevels } from '@/components/home/PassportLevels';
import { ArchitectureStack } from '@/components/home/ArchitectureStack';

export const metadata: Metadata = {
  title: 'RivicQ Privacy Protocol — Verify Trust Without Exposing Identity',
  description:
    'Privacy-preserving verification infrastructure for credentials, eligibility and digital claims. Explore the interactive verification flow, Privacy Passport, selective disclosure, real SDK and versioned API.',
  openGraph: {
    title: 'RivicQ Privacy Protocol — Verify Trust Without Exposing Identity',
    description:
      'Prove what needs to be verified. Reveal only what needs to be known. Explore RivicQ privacy-preserving verification infrastructure.',
    type: 'website',
    siteName: 'RivicQ Protocol',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RivicQ Privacy Protocol',
    description: 'Privacy-preserving verification infrastructure for credentials, eligibility and digital claims.',
  },
};

const capabilities = [
  {
    number: '01',
    title: 'Zero-Knowledge Proofs',
    detail: 'Generate and verify proofs that establish specific claims without unnecessarily exposing the underlying information.',
    href: '/studio',
    cta: 'Explore Proof Engine',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: Workflow,
    meta: 'Schnorr · CDS94 range proofs',
  },
  {
    number: '02',
    title: 'Privacy Passport',
    detail: 'A privacy-preserving credential and verification experience based on the protocol’s supported levels and policies.',
    href: '/passport',
    cta: 'Explore Privacy Passport',
    status: 'Experimental',
    tone: 'experimental' as const,
    icon: BadgeCheck,
    meta: 'L0–L3 · demo issuers',
  },
  {
    number: '03',
    title: 'Selective Disclosure',
    detail: 'Reveal only the claims needed for a verification request while unselected data stays within the holder boundary.',
    href: '/disclosure',
    cta: 'Explore Selective Disclosure',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: Eye,
    meta: 'Merkle openings · nonce binding',
  },
  {
    number: '04',
    title: 'Credential Verification',
    detail: 'Support credential issuance and presentation with separate proof validation and issuer trust evaluation.',
    href: '/explorer',
    cta: 'Explore Credential Verification',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: ShieldCheck,
    meta: 'Issuer signature · holder proof',
  },
  {
    number: '05',
    title: 'Merkle Verification',
    detail: 'Create cryptographic commitments, construct supported Poseidon Merkle trees and verify inclusion paths.',
    href: '/merkle',
    cta: 'Explore Merkle Workbench',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: GitBranch,
    meta: 'Poseidon · BN254 · inclusion proofs',
  },
  {
    number: '06',
    title: 'Developer SDK and APIs',
    detail: 'Integrate supported privacy-preserving verification workflows into applications through a typed client and versioned API.',
    href: '/developers',
    cta: 'Explore Developer Platform',
    status: 'Source available',
    tone: 'experimental' as const,
    icon: Code2,
    meta: '19 endpoints · source-only SDK',
  },
];

const principles = [
  'Cryptographic proof verification',
  'Data minimisation',
  'Holder-side control',
  'Selective disclosure',
  'Challenge and replay protection',
  'Issuer trust evaluation',
  'Credential lifecycle',
  'Secure API architecture',
];

const trustChecks = [
  {
    title: 'Cryptographic validity',
    status: 'Implemented',
    tone: 'implemented' as const,
    detail: 'The verifier re-parses artifacts and recomputes the statements. Tampered proofs, values and nonces fail.',
  },
  {
    title: 'Issuer authenticity',
    status: 'Configurable',
    tone: 'experimental' as const,
    detail: 'Verification evaluates a configured issuer allowlist. Demo issuer keys are public and grant no identity assurance.',
  },
  {
    title: 'Credential status',
    status: 'Not implemented',
    tone: 'planned' as const,
    detail: 'There is no production revocation registry, status list or issuer lifecycle service in this controlled pilot.',
  },
  {
    title: 'Trust-policy compliance',
    status: 'Partial',
    tone: 'warning' as const,
    detail: 'Level and context policies are evaluated, but no certification, eIDAS accreditation or regulatory compliance is asserted.',
  },
];

const sdkExample = `import { presentCredential } from '@rivicq/protocol-core';
import { RivicQClient } from '@rivicq/protocol-sdk';

const client = new RivicQClient({
  baseUrl: 'https://protocol.rivicq.com',
  timeoutMs: 10_000,
});

// 1. The verifier issues a fresh, single-use challenge.
const challenge = await client.createChallenge();

// 2. The holder creates the minimum presentation locally.
const presentation = presentCredential({
  credential,              // signed credential
  vault,                   // private openings — never uploaded
  holderPrivateKey,        // holder-side key
  disclose: ['country', 'membershipTier'],
  nonce: challenge.nonce,
});

// 3. The verifier checks the presentation independently.
const result = await client.verifyCredential(
  presentation,
  challenge.nonce,
  challenge.challengeId,
);

if (!result.valid) {
  throw new Error(result.reason ?? 'verification rejected');
}`;

const developerSteps = [
  {
    title: 'Add the packages',
    detail: 'Use the repository workspace today. The core and SDK packages are not yet published to npm.',
    icon: Boxes,
  },
  {
    title: 'Obtain a credential',
    detail: 'Issue a demo credential or bring a compatible issuer-signed credential and private vault.',
    icon: KeyRound,
  },
  {
    title: 'Generate locally',
    detail: 'Select the minimum claims and create the proof in the holder environment.',
    icon: Fingerprint,
  },
  {
    title: 'Request a challenge',
    detail: 'The verifier issues a nonce and optional single-use challenge ID.',
    icon: Sparkles,
  },
  {
    title: 'Verify independently',
    detail: 'Submit the presentation to the verifier for cryptographic and policy checks.',
    icon: ShieldCheck,
  },
  {
    title: 'Handle the result',
    detail: 'Use the verdict, disclosed claims, requestId and engine metadata in your application.',
    icon: FileCheck2,
  },
];

const quickstart = `git clone https://github.com/RivicQ/rivicq-protocol.git
cd rivicq-protocol
npm install
npm run dev`;

function SectionIntro({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-[760px]">
        <div className="mono flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-strong">
          <span className="h-px w-8 bg-primary/60" aria-hidden="true" />
          {eyebrow}
        </div>
        <h2 className="mt-4 text-[32px] font-semibold leading-[1.04] tracking-[-0.045em] text-ink sm:text-[40px] xl:text-[46px]">
          {title}
        </h2>
        <p className="mt-4 max-w-[680px] text-[13.5px] leading-relaxed text-muted sm:text-sm">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export default function HomePage() {
  const passportLevels = [0, 1, 2, 3].map((level) => PASSPORT_LEVEL_POLICIES[level as 0 | 1 | 2 | 3]);

  return (
    <div className="overflow-x-clip">
      <section className="home-hero-bg relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 home-fine-grid opacity-70" aria-hidden="true" />
        <div className="pointer-events-none absolute left-[8%] top-0 h-[520px] w-px bg-gradient-to-b from-transparent via-primary/20 to-transparent" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1440px] px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16 xl:px-10 xl:pt-20">
          <div className="grid items-center gap-10 xl:grid-cols-[0.82fr_1.18fr] xl:gap-12">
            <div className="max-w-[620px]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand" dot>Privacy-preserving verification infrastructure</Badge>
                <span className="rounded-full border border-line px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-faint">
                  Controlled pilot
                </span>
              </div>

              <h1 aria-label="Verify Trust. Without Exposing Identity." className="mt-7 text-[44px] font-semibold leading-[0.98] tracking-[-0.055em] text-ink sm:text-[62px] xl:text-[70px]">
                Verify Trust.
                <br />
                <span className="bg-gradient-to-r from-primary-strong via-primary-strong to-primary bg-clip-text text-transparent">
                  Without Exposing Identity.
                </span>
              </h1>

              <p className="mt-6 max-w-[560px] text-[15px] leading-relaxed text-muted sm:text-base">
                RivicQ Privacy Protocol enables organisations and developers to verify credentials, eligibility and digital
                claims through privacy-preserving cryptographic proofs — revealing only the information required.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-2.5">
                <ButtonLink href="#protocol-flow" variant="primary" size="lg" trailing={<ArrowRight />}>
                  Explore Privacy Protocol
                </ButtonLink>
                <ButtonLink href="/playground" variant="secondary" size="lg" trailing={<Terminal />}>
                  Open Developer Playground
                </ButtonLink>
                <Link href="/architecture" className="ml-1 text-[11px] font-medium text-muted underline-offset-4 transition-colors hover:text-ink hover:underline">
                  Explore Architecture
                </Link>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-faint">
                {['Credentials', 'Zero-Knowledge Proofs', 'Selective Disclosure', 'Independent Verification'].map((item, index) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    {index > 0 ? <span className="h-3 w-px bg-line-strong" aria-hidden="true" /> : null}
                    {item}
                  </span>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-[10px] text-faint">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-success" /> Real proof artifacts</span>
                <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-3.5 w-3.5 text-primary-strong" /> Witnesses stay in the holder boundary</span>
                <Link href="/security" className="underline-offset-4 hover:text-muted hover:underline">No independent audit yet</Link>
              </div>
            </div>

            <div className="min-w-0">
              <PrivacyFlow />
            </div>
          </div>
        </div>
      </section>

      <section id="privacy-problem" className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
        <Reveal>
          <SectionIntro
            eyebrow="The privacy problem"
            title={<>Verification Should Not Require Unnecessary Disclosure.</>}
            description={
              <>
                Digital verification often treats the entire credential as the minimum. The result is repeated exposure of
                personal data, verifier-side copies and decisions made with far more information than the question requires.
              </>
            }
          />
        </Reveal>
        <Reveal delay={80} className="mt-8">
          <PrivacyComparison />
        </Reveal>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ['Excessive sharing', 'A yes/no decision can trigger a complete record exchange.'],
            ['Repeated exposure', 'The same sensitive credential is presented to verifier after verifier.'],
            ['Unneeded storage', 'Verifiers accumulate data they never needed for the decision.'],
          ].map(([title, detail], index) => (
            <Reveal key={title} delay={index * 60} className="rounded-xl border border-line bg-surface/40 px-4 py-3">
              <div className="mono text-[9px] text-primary-strong">0{index + 1}</div>
              <div className="mt-1 text-[12px] font-medium text-ink">{title}</div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-faint">{detail}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="border-y border-line bg-elevated/35">
        <section id="protocol-flow" className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
          <Reveal>
            <SectionIntro
              eyebrow="How RivicQ works"
              title={<>From Credentials to Verifiable Proofs.</>}
              description={
                <>
                  Follow the information flow across issuance, holder-side proof generation and independent verification.
                  Select any component to inspect its role. The map distinguishes implemented behavior from policy and
                  lifecycle gaps.
                </>
              }
              action={
                <ButtonLink href="/architecture" variant="outline" size="sm" trailing={<ArrowUpRight />}>
                  Full architecture
                </ButtonLink>
              }
            />
          </Reveal>
          <Reveal delay={80} className="mt-8">
            <HowItWorksMap />
          </Reveal>
        </section>
      </div>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
        <Reveal>
          <SectionIntro
            eyebrow="Core capabilities"
            title={<>One Protocol. Multiple Privacy-Preserving Workflows.</>}
            description="Six working surfaces built on the same verifier boundary. Status labels describe this repository, not an audit or production certification."
            action={
              <Link href="/use-cases" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary-strong hover:underline">
                See real-world use cases <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
        </Reveal>
        <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {capabilities.map((capability, index) => {
            const Icon = capability.icon;
            return (
              <Reveal key={capability.number} delay={(index % 3) * 60}>
                <Link
                  href={capability.href}
                  className="group flex h-full min-h-[238px] flex-col rounded-2xl border border-line bg-surface/48 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface/80 hover:shadow-[0_20px_55px_-35px_rgba(124,77,219,0.55)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="mono text-[10px] text-faint">{capability.number}</span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.075] text-primary-strong transition-transform duration-300 group-hover:scale-105">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <Badge variant={capability.tone}>{capability.status}</Badge>
                  </div>
                  <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.02em] text-ink">{capability.title}</h3>
                  <p className="mt-2 flex-1 text-[11.5px] leading-relaxed text-muted">{capability.detail}</p>
                  <div className="mt-4 border-t border-line pt-3">
                    <div className="mono text-[9px] text-faint">{capability.meta}</div>
                    <div className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-primary-strong">
                      {capability.cta}
                      <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      <div className="border-y border-line bg-elevated/30">
        <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
          <Reveal>
            <SectionIntro
              eyebrow="Real-world use cases"
              title={<>Privacy Infrastructure for Real-World Verification.</>}
              description="Each workflow states the problem, the minimum disclosure and what remains private. Proof validity is always separate from issuer trust and source-data accuracy."
              action={
                <Link href="/use-cases" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary-strong hover:underline">
                  All use-case evidence <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
          </Reveal>
          <Reveal delay={80} className="mt-8">
            <UseCaseExplorer />
          </Reveal>
        </section>
      </div>

      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 home-dot-grid opacity-25" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <Reveal>
              <SectionIntro
                eyebrow="Privacy Passport"
                title={<>Your Credentials. Your Control. Your Proof.</>}
                description={
                  <>
                    A leveled credential experience built around holder control: choose a scenario, disclose the minimum, prove
                    thresholds where supported and inspect exactly what the verifier received.
                  </>
                }
                action={
                  <ButtonLink href="/passport" variant="primary" size="md" trailing={<ArrowRight />}>
                    Explore Privacy Passport
                  </ButtonLink>
                }
              />
              <div className="mt-5 rounded-xl border border-warning/20 bg-warning/[0.035] px-4 py-3 text-[10.5px] leading-relaxed text-muted">
                <span className="font-semibold text-warning">Pilot boundary:</span> demo issuer keys are public. Levels describe
                protocol requirements, not real-world identity assurance. L3 sealed claims use a local research simulation.
                Revocation is not implemented.
              </div>
            </Reveal>
            <Reveal delay={80}>
              <PassportLevels levels={passportLevels} />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
        <Reveal>
          <SectionIntro
            eyebrow="Developer experience"
            title={<>Build Privacy-Preserving Applications.</>}
            description="A small, inspectable integration surface: create a challenge, generate the presentation where the private data lives, submit it, and handle an independently verified result."
            action={
              <ButtonLink href="/developers" variant="primary" size="md" trailing={<ArrowRight />}>
                Start Building
              </ButtonLink>
            }
          />
        </Reveal>

        <div className="mt-8 grid gap-4 xl:grid-cols-[0.82fr_1.18fr]">
          <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-surface/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Quickstart</div>
                <Badge variant="warning">Source-only SDK</Badge>
              </div>
              <CodeBlock code={quickstart} title="terminal" language="bash" maxHeight={128} className="mt-3" />
              <p className="mt-2 text-[9.5px] leading-relaxed text-faint">
                The SDK and core packages are workspace-linked in this repository. npm publication is pending release approval;
                do not treat an npm install command as available until the packages are published.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {developerSteps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="rounded-xl border border-line bg-surface/40 p-3">
                    <div className="flex items-center justify-between">
                      <Icon className="h-3.5 w-3.5 text-primary-strong" />
                      <span className="mono text-[8.5px] text-faint">0{index + 1}</span>
                    </div>
                    <div className="mt-2 text-[11px] font-medium text-ink">{step.title}</div>
                    <p className="mt-1 text-[9.5px] leading-relaxed text-faint">{step.detail}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { href: '/docs/SDK_GUIDE', label: 'SDK docs', icon: BookOpen },
                { href: '/api', label: 'API reference', icon: Braces },
                { href: '/playground', label: 'Playground', icon: Terminal },
                { href: 'https://github.com/RivicQ/rivicq-protocol', label: 'GitHub', icon: Code2, external: true },
              ].map((item) => {
                const Icon = item.icon;
                const className = 'inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[10px] font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink';
                return item.external ? (
                  <a key={item.href} href={item.href} target="_blank" rel="noreferrer" className={className}>
                    <Icon className="h-3 w-3" /> {item.label} <ArrowUpRight className="h-2.5 w-2.5" />
                  </a>
                ) : (
                  <Link key={item.href} href={item.href} className={className}>
                    <Icon className="h-3 w-3" /> {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line-strong bg-[#0b0912] shadow-panel">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
              <div className="flex items-center gap-2 text-[10px] font-medium text-muted">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-danger/70" />
                  <span className="h-2 w-2 rounded-full bg-warning/70" />
                  <span className="h-2 w-2 rounded-full bg-success/70" />
                </span>
                verify.ts
              </div>
              <span className="mono text-[9px] text-faint">actual SDK method names</span>
            </div>
            <pre className="mono overflow-auto p-4 text-[10.5px] leading-[1.75] text-[#d8cff0]">
              <code>{sdkExample}</code>
            </pre>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface/40 px-4 py-2 text-[9px] text-faint">
              <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> presentation built locally</span>
              <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> verifier checks independently</span>
              <span className="inline-flex items-center gap-1"><LockKeyhole className="h-3 w-3 text-primary-strong" /> vault never transmitted</span>
            </div>
          </div>
        </div>
      </section>

      <div className="border-y border-line bg-elevated/30">
        <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
          <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr]">
            <Reveal>
              <SectionIntro
                eyebrow="Security and trust"
                title={<>Privacy Is an Engineering Requirement.</>}
                description="Cryptographic validity, issuer authenticity, credential status and trust-policy compliance are separate questions. The product keeps them separate instead of collapsing them into a single badge."
              />
              <div className="mt-5 grid grid-cols-2 gap-1.5">
                {principles.map((principle) => (
                  <div key={principle} className="flex items-center gap-1.5 rounded-md border border-line bg-surface/40 px-2.5 py-1.5 text-[9.5px] text-muted">
                    <Check className="h-3 w-3 shrink-0 text-success" />
                    {principle}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <ButtonLink href="/security" variant="outline" size="sm" trailing={<ArrowRight />}>
                  Open Security Centre
                </ButtonLink>
                <ButtonLink href="/docs/SECURITY_MODEL" variant="ghost" size="sm">
                  Security model
                </ButtonLink>
              </div>
            </Reveal>
            <Reveal delay={80} className="grid gap-2 sm:grid-cols-2">
              {trustChecks.map((check) => (
                <div key={check.title} className="rounded-xl border border-line bg-surface/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary-strong" />
                    <Badge variant={check.tone}>{check.status}</Badge>
                  </div>
                  <div className="mt-3 text-[13px] font-semibold text-ink">{check.title}</div>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{check.detail}</p>
                </div>
              ))}
              <div className="rounded-xl border border-warning/20 bg-warning/[0.035] p-4 sm:col-span-2">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-warning">
                  <CircuitBoard className="h-3.5 w-3.5" /> Scope of claims
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  No independent audit, no certification, no post-quantum security and no production issuer lifecycle are
                  claimed. Demo credentials prove workflow mechanics, not real-world identity or source-data truth. Confidential
                  compute is a local research simulation.
                </p>
              </div>
            </Reveal>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
        <Reveal>
          <SectionIntro
            eyebrow="Protocol architecture"
            title={<>A Protocol Surface You Can Inspect.</>}
            description="Seven implementation layers, from the web workbench to the cryptographic core. Select a layer to inspect its responsibility and evidence status. Experimental surfaces are labelled."
            action={
              <ButtonLink href="/architecture" variant="outline" size="sm" trailing={<ArrowUpRight />}>
                Interactive architecture explorer
              </ButtonLink>
            }
          />
        </Reveal>
        <Reveal delay={80} className="mt-8">
          <ArchitectureStack />
        </Reveal>
      </section>

      <section className="relative mx-auto max-w-[1440px] px-5 pb-4 sm:px-8 xl:px-10">
        <Reveal>
          <div className="relative overflow-hidden rounded-[28px] border border-primary/25 bg-[radial-gradient(900px_430px_at_50%_-10%,rgba(124,77,219,0.24),transparent_65%),linear-gradient(180deg,var(--surface),var(--bg-elevated))] px-6 py-16 text-center sm:px-10 sm:py-20">
            <div className="pointer-events-none absolute inset-0 home-fine-grid opacity-50" aria-hidden="true" />
            <div className="relative mx-auto max-w-[760px]">
              <div className="mono inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/[0.08] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-primary-strong">
                <Sparkles className="h-3 w-3" /> Controlled pilot · v0.2.0-pilot.1
              </div>
              <h2 className="mt-5 text-[34px] font-semibold leading-[1.03] tracking-[-0.05em] text-ink sm:text-[50px]">
                Build a More Private Digital Economy.
              </h2>
              <p className="mx-auto mt-4 max-w-[620px] text-[13px] leading-relaxed text-muted sm:text-sm">
                Explore privacy-preserving verification infrastructure for the next generation of digital identity,
                credentials and trusted applications.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-2.5">
                <ButtonLink href="/architecture" variant="primary" size="lg" trailing={<ArrowRight />}>
                  Explore the Protocol.
                </ButtonLink>
                <ButtonLink href="/developers" variant="secondary" size="lg" trailing={<Code2 />}>
                  Start Building.
                </ButtonLink>
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[9.5px] text-faint">
                <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> open source core</span>
                <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> documented boundaries</span>
                <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> no unexplained claims</span>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
