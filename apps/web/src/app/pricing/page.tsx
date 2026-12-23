import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Building2, Check, Minus, Scale, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Enterprise pricing & packaging',
  description:
    'Proposed RivicQ Enterprise editions: free MIT core, paid 8-week pilot, Team and Business subscriptions, Scale, add-ons, licensing and terms. A proposal — not an offer.',
};

interface Edition {
  name: string;
  price: string;
  cadence?: string;
  summary: string;
  cta: { href: string; label: string };
  highlight?: boolean;
  features: string[];
  notIncluded?: string[];
}

const editions: Edition[] = [
  {
    name: 'MIT Core',
    price: 'Free',
    summary: 'The protocol, cryptographic engine, SDK and public verification API. Open source, forever.',
    cta: { href: '/docs/PRODUCT_OVERVIEW', label: 'Explore the core' },
    features: [
      'Protocol core, Schnorr, range proofs, Merkle and commitments',
      'TypeScript SDK and /api/v1 verification routes',
      'Public documentation and interactive demos',
      'Self-host the platform under MIT',
    ],
    notIncluded: ['Enterprise console, RBAC, issuer registry, audit and quotas'],
  },
  {
    name: 'Pilot',
    price: '$7,500',
    cadence: 'fixed · 8 weeks',
    summary: 'A scoped evaluation of the enterprise control plane with onboarding and weekly review.',
    cta: { href: '/demo', label: 'Discuss a pilot' },
    features: [
      '1 organisation · 2 issuers · 2 verifiers',
      '25,000 verifications and 1,000 credential issuances included',
      'Staging environment plus local deployment',
      'Onboarding and weekly pilot reviews',
      'Fee credited toward the first annual plan',
    ],
    notIncluded: ['Production use or an SLA', 'External KMS/HSM or SSO'],
  },
  {
    name: 'Team',
    price: '$24,000',
    cadence: 'per year',
    summary: 'For one product team putting privacy-preserving verification into production.',
    cta: { href: '/demo', label: 'Request pricing' },
    highlight: true,
    features: [
      '1 organisation · 5 issuers · 10 verifiers',
      '50,000 verifications / month included, then $0.008 each',
      '2,000 credential issuances / month included',
      'Single production region, staging included',
      'Business-hours support, next business day response',
      'Commercial licence for @rivicq/enterprise',
    ],
    notIncluded: ['External KMS/HSM, SSO and SIEM export (planned add-ons)'],
  },
  {
    name: 'Business',
    price: '$60,000',
    cadence: 'per year',
    summary: 'For multiple programmes that need more capacity, environments and support coverage.',
    cta: { href: '/demo', label: 'Request pricing' },
    features: [
      'Up to 5 organisations · 20 issuers · 40 verifiers',
      '250,000 verifications / month included, then $0.005 each',
      '10,000 credential issuances / month included',
      'Staging + production, 24×5 support with P1 bridge',
      'Security documentation and DPA',
    ],
    notIncluded: ['Multi-region and 24×7 coverage (Scale)'],
  },
];

const comparisonRows: Array<{ label: string; values: [string, string, string, string, string] }> = [
  { label: 'Indicative price', values: ['Free', '$7,500 fixed', '$24,000 / yr', '$60,000 / yr', 'From $150,000 / yr'] },
  { label: 'Organisations', values: ['—', '1', '1', 'Up to 5', 'Custom'] },
  { label: 'Issuers / verifiers', values: ['—', '2 / 2', '5 / 10', '20 / 40', 'Custom'] },
  { label: 'Included verifications', values: ['—', '25,000 total', '50,000 / mo', '250,000 / mo', 'Committed volume'] },
  { label: 'Overage per verification', values: ['—', '—', '$0.008', '$0.005', 'Volume band'] },
  { label: 'Included issuances', values: ['—', '1,000 total', '2,000 / mo', '10,000 / mo', 'Committed volume'] },
  { label: 'Environments', values: ['Self-hosted', 'Staging + local', 'Single production region', 'Staging + production', 'Multi-region / dedicated'] },
  { label: 'Support', values: ['Community', 'Onboarding + weekly review', 'Business hours, next business day', '24×5 + P1 bridge', '24×7, named contact'] },
  { label: 'SLA', values: ['None', 'None (pilot plan)', 'Best effort', '99.5% target*', '99.9% target*, custom'] },
  { label: 'Security review / DPA', values: ['Community only', 'Mutual NDA, security doc', 'Security doc + DPA', 'DPA + annual review', 'Custom + audit support'] },
];

const addons: Array<{ name: string; price: string; status: 'implemented' | 'planned'; note: string }> = [
  { name: 'Onboarding / integration workshop', price: '$5,000 one-off', status: 'implemented', note: 'Available as a manual engagement.' },
  { name: 'Additional issuer pack (5 issuers)', price: '$3,000 / year', status: 'implemented', note: 'Capacity add-on for current plans.' },
  { name: 'SSO (OIDC/SAML)', price: '$6,000 / year', status: 'planned', note: 'Not implemented; sell only once delivered and verified.' },
  { name: 'External KMS/HSM signer', price: '$18,000 / year', status: 'planned', note: 'Issuer registration returns 501 EXTERNAL_SIGNER_REQUIRED today.' },
  { name: 'Audit-log export / SIEM streaming', price: '$9,000 / year', status: 'planned', note: 'API pull exists; streaming export does not.' },
  { name: 'Premium support (24×7, 1-hr P1)', price: '20% of subscription', status: 'planned', note: 'To be staffed before sale.' },
];

const included = [
  'Enterprise console: issuers, policies, verifiers, credentials, verify, audit, API keys, team',
  'RBAC with five roles, scoped API keys and organisation/project isolation',
  'Single-use verification challenges, signed status lists and selective disclosure',
  'Quotas, usage reporting, audit log and authenticated /api/enterprise/v1 surface',
  'Sealed software issuer keys with a customer-supplied master key',
];

const notIncluded = [
  'Identity proofing, holder wallets or end-user support',
  'SOC 2, ISO 27001, or independent penetration-test reports — none exist yet',
  'HSM-backed key custody or key ceremony (roadmap)',
  'Any claim of independent audit for the core protocol',
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Building2 className="h-3.5 w-3.5" /> Enterprise pricing
          </>
        }
        badge={<Badge variant="warning">Proposed · not an offer</Badge>}
        title="Pricing that starts with an open protocol"
        description="The cryptographic core stays MIT-licensed. Paid editions cover the enterprise control plane, operations, support and hosted capacity — priced on successful verifications, not seats."
        actions={
          <Link
            href="/enterprise"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Open Enterprise Console <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <Callout variant="warning" title="A proposal for pilot discussions">
          These figures are planning hypotheses, not an offer, price list or commitment. No customers, LOIs, paid pilots or
          revenue exist today. Hosted Cloudflare deployment, external KMS, SSO and audit certifications are not yet delivered or
          verified. Enterprise software in <span className="mono">enterprise/</span> is source-available for evaluation under{' '}
          <span className="mono">enterprise/LICENSE</span>; production or hosted use requires a commercial agreement.
        </Callout>

        <Section title="Editions" description="Unlimited team members on every paid edition. Capacity is measured in organisations, issuers, verifiers and verifications.">
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
            {editions.map((edition) => (
              <Card
                key={edition.name}
                className={edition.highlight ? 'relative overflow-hidden border-primary/40' : undefined}
              >
                {edition.highlight ? (
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/0 via-primary to-primary/0" />
                ) : null}
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      {edition.name}
                      {edition.highlight ? <Badge variant="brand">Most common</Badge> : null}
                    </span>
                  }
                  description={edition.summary}
                  className="flex-col items-start gap-0"
                />
                <CardBody className="space-y-4">
                  <div>
                    <span className="text-2xl font-semibold tracking-[-0.02em] text-ink">{edition.price}</span>
                    {edition.cadence ? <span className="ml-1.5 text-[11px] text-faint">{edition.cadence}</span> : null}
                  </div>
                  <ul className="space-y-2">
                    {edition.features.map((feature) => (
                      <li key={feature} className="flex gap-2 text-xs leading-relaxed text-muted">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                    {edition.notIncluded?.map((feature) => (
                      <li key={feature} className="flex gap-2 text-xs leading-relaxed text-faint">
                        <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <ButtonLink
                    href={edition.cta.href}
                    variant={edition.highlight ? 'primary' : 'secondary'}
                    size="sm"
                    className="w-full justify-center"
                  >
                    {edition.cta.label}
                  </ButtonLink>
                </CardBody>
              </Card>
            ))}
          </div>

          <Card className="border-dashed">
            <CardBody className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-ink">Scale / custom — from $150,000 per year</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Committed verification volume, multiple regions or dedicated environments, 24×7 support, 99.9% target SLA
                    and custom security-review support. Priced with volume bands.
                  </p>
                </div>
              </div>
              <ButtonLink href="/demo" variant="secondary" size="sm" className="shrink-0">
                Talk to us
              </ButtonLink>
            </CardBody>
          </Card>
        </Section>

        <Section title="Compare editions" description="Indicative figures for discussion. Daily quota caps are configured per contract in the quota engine (monthly allowance ÷ 30).">
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/60 text-[10px] uppercase tracking-[0.1em] text-faint">
                  <th className="px-4 py-3 font-semibold">Feature</th>
                  <th className="px-4 py-3 font-semibold">MIT Core</th>
                  <th className="px-4 py-3 font-semibold">Pilot</th>
                  <th className="px-4 py-3 font-semibold text-ink">Team</th>
                  <th className="px-4 py-3 font-semibold">Business</th>
                  <th className="px-4 py-3 font-semibold">Scale</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.label} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5 font-medium text-ink">{row.label}</td>
                    {row.values.map((value, index) => (
                      <td key={`${row.label}-${index}`} className="px-4 py-2.5 text-muted">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-faint">
            *Uptime targets become credit-backed only once a production environment is operated and measured. Pilot capacity is
            configured as daily caps of roughly 1,200 verifications, 50 issuances and 1,500 challenges.
          </p>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="What every paid plan includes" description="The same control plane and guarantees, scaled by capacity." />
            <CardBody>
              <ul className="space-y-2.5">
                {included.map((item) => (
                  <li key={item} className="flex gap-2.5 text-xs leading-relaxed text-muted">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Not included — and not claimed" description="Sold only once delivered, verified and documented." />
            <CardBody>
              <ul className="space-y-2.5">
                {notIncluded.map((item) => (
                  <li key={item} className="flex gap-2.5 text-xs leading-relaxed text-muted">
                    <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-lg border border-warning/20 bg-warning/[0.035] px-3 py-2 text-[11px] leading-relaxed text-muted">
                Holder vaults are held by the holder and never stored by the platform, so they cannot be exported or recovered
                by RivicQ.
              </div>
            </CardBody>
          </Card>
        </div>

        <Section title="Add-ons & services" description="Indicative list prices. Planned items are not yet available for sale.">
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/60 text-[10px] uppercase tracking-[0.1em] text-faint">
                  <th className="px-4 py-3 font-semibold">Add-on</th>
                  <th className="px-4 py-3 font-semibold">Indicative price</th>
                  <th className="px-4 py-3 font-semibold">Availability</th>
                  <th className="px-4 py-3 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {addons.map((addon) => (
                  <tr key={addon.name} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5 font-medium text-ink">{addon.name}</td>
                    <td className="px-4 py-2.5 text-muted">{addon.price}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={addon.status}>{addon.status === 'implemented' ? 'available' : 'planned'}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{addon.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader title="Discounts & terms" />
            <CardBody>
              <ul className="space-y-2 text-xs leading-relaxed text-muted">
                <li>Annual prepay: 10% off; 2-year prepay: 15% off.</li>
                <li>Nonprofit, education and public-interest research: up to 30% off, subject to approval.</li>
                <li>Design-partner cohort (first 3–5 customers): up to 50% off the first annual Team or Business term in exchange for feedback and a case study.</li>
                <li>Net 30 invoicing, annual upfront. Monthly billing available on Team at +10%.</li>
                <li>Overage billed monthly in arrears from usage counters; hard quota caps on request.</li>
              </ul>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Licensing" />
            <CardBody>
              <ul className="space-y-2 text-xs leading-relaxed text-muted">
                <li>
                  <span className="text-ink">Platform &amp; core</span> — MIT. Free to use, modify and self-host.
                </li>
                <li>
                  <span className="text-ink">@rivicq/enterprise</span> — source-available evaluation licence (
                  <span className="mono">enterprise/LICENSE</span>). Evaluation and pilot use are permitted; production,
                  commercial or hosted-service use requires a commercial agreement.
                </li>
                <li>
                  <span className="text-ink">Legacy prototype</span> — proprietary; not part of this product.
                </li>
              </ul>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Open questions we are testing" />
            <CardBody>
              <ul className="space-y-2 text-xs leading-relaxed text-muted">
                <li>Is the buyer product, security, compliance or operations?</li>
                <li>Self-hosted licence or hosted subscription?</li>
                <li>Which artifacts gate a purchase: pen-test letter, DPA, HSM-backed keys, SOC 2 roadmap?</li>
                <li>Is verification priced per successful check, per credential or per active holder?</li>
              </ul>
              <Link href="/docs/ENTERPRISE_PRICING" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary-strong underline underline-offset-2">
                <Scale className="h-3.5 w-3.5" aria-hidden="true" /> Full pricing & packaging assumptions
              </Link>
            </CardBody>
          </Card>
        </div>

        <Card className="border-primary/25">
          <CardBody className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-ink">Start with the protocol, then scope a pilot</div>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                Try the verification flows in the browser, inspect the enterprise console with a local account, or request a
                guided pilot conversation. No hosted enterprise environment is publicly available yet.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/enterprise" variant="primary" size="sm">
                Enterprise Console
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" size="sm">
                Request a demo
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
