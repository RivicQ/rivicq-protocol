import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, Scale } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Licensing & Legal',
  description:
    'RivicQ Protocol licensing resolution: MIT for the new platform and protocol core, proprietary terms for legacy enterprise modules, third-party notices and legal disclaimers.',
};

const licenses = [
  {
    scope: 'RivicQ Protocol platform (this release)',
    paths: 'apps/web, packages/core, packages/sdk, docs, root configuration',
    license: 'MIT',
    file: 'LICENSE',
    detail: 'Permissive open-source license. Includes copyright and warranty disclaimer. This resolves the previous ambiguity for the new product surface.',
  },
  {
    scope: 'Legacy crosschain-hub prototype',
    paths: 'crosschain-hub/',
    license: 'Proprietary (legacy)',
    file: 'LICENSE-ENTERPRISE',
    detail: 'Retained for historical reference. Contains no verified production cryptography. Do not deploy it as the RivicQ protocol. Its prior mixed licensing is explicitly resolved by this notice.',
  },
  {
    scope: 'Third-party dependencies',
    paths: 'package-lock.json dependency tree',
    license: 'Various permissive licenses',
    file: 'License texts in each package',
    detail: 'Includes MIT/Apache-2.0/ISC dependencies such as Next.js, React, noble curves and hashes, poseidon-lite, zod and Tailwind CSS. Review the lockfile for the complete set.',
  },
];

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Scale className="h-3.5 w-3.5" /> Licensing &amp; legal
          </>
        }
        badge={<Badge variant="neutral">Summary</Badge>}
        title="Clear boundaries, explicit resolution"
        description="The repository previously mixed an MIT claim with a proprietary legacy directory. This release resolves licensing explicitly rather than leaving it ambiguous. This page is a summary, not legal advice."
      />

      <div className="mt-6 space-y-8">
        <Callout variant="info" title="Licensing resolution">
          The new protocol platform is MIT licensed. The legacy <span className="mono">crosschain-hub</span> prototype retains
          proprietary legacy terms and is excluded from the open-source grant. Root-level license files define the boundary; where
          they conflict with historical README text, the root license files govern.
        </Callout>

        <Section title="License map">
          <div className="space-y-3">
            {licenses.map((entry) => (
              <div key={entry.scope} className="rounded-xl border border-line bg-surface/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-ink">{entry.scope}</div>
                  <Badge variant={entry.license === 'MIT' ? 'implemented' : 'legacy'}>{entry.license}</Badge>
                </div>
                <div className="mono mt-1 text-[10.5px] text-faint">{entry.paths}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{entry.detail}</p>
                <div className="mt-1.5 text-2xs text-faint">License file: {entry.file}</div>
              </div>
            ))}
          </div>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="No warranty">
            <p className="text-xs leading-relaxed text-muted">
              Software is provided “as is”, without warranty of any kind, express or implied, including merchantability, fitness
              for a particular purpose and non-infringement. Cryptography is dual-use and easy to misuse. You are responsible for
              independent review before relying on any verification result in production.
            </p>
          </Section>
          <Section title="Verification is not truth">
            <p className="text-xs leading-relaxed text-muted">
              A valid artifact means a formally defined statement verified under stated assumptions. It does not establish the
              truth of arbitrary real-world claims, the correctness of external data sources, the absence of application bugs, or
              regulatory compliance. Demo credentials are signed with a public key and confer no identity assurance.
            </p>
          </Section>
        </div>

        <Section title="Trademarks & attribution">
          <p className="text-xs leading-relaxed text-muted">
            “RivicQ” and the RivicQ logo are trademarks of RivicQ GmbH i.G. Use of the name or logo does not imply endorsement. The
            official logo in this repository may be used to refer to the project in documentation and integration materials; do
            not alter the mark. Third-party product names remain the property of their respective owners.
          </p>
        </Section>

        <Section title="Provider & legal notice">
          <div className="rounded-xl border border-line bg-surface/60 p-4">
            <div className="text-sm font-semibold text-ink">RivicQ GmbH i.G.</div>
            <div className="mt-1 text-xs leading-relaxed text-muted">
              Berlin, Germany
              <br />
              <span className="mono text-[10.5px] text-faint">In Gründung — full postal address and register details pending.</span>
            </div>
            <div className="mt-2 text-2xs">
              <Link href="/imprint" className="text-primary-strong underline underline-offset-2">
                Impressum (legal notice)
              </Link>
            </div>
          </div>
        </Section>

        <Section title="Export, compliance & data">
          <ul className="space-y-2 text-xs leading-relaxed text-muted">
            <li>Cryptographic software may be subject to export-control or import regulations in your jurisdiction. You are responsible for compliance.</li>
            <li>The public playground is not a data controller for personal data you should not enter. Do not submit personal data, secrets or production keys.</li>
            <li>The demos use synthetic attributes. The credential issuer is intentionally public; treat all demo credentials as public data.</li>
            <li>For enterprise licensing of legacy modules, contact legal@rivicq.com.</li>
          </ul>
        </Section>

        <div className="rounded-xl border border-line bg-surface/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <FileText className="h-3.5 w-3.5 text-primary-strong" /> Read the full texts
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-2xs">
            <a href="https://github.com/RivicQ/rivicq-protocol/blob/main/LICENSE" className="text-primary-strong underline underline-offset-2">LICENSE (MIT)</a>
            <a href="https://github.com/RivicQ/rivicq-protocol/blob/main/LICENSE-ENTERPRISE" className="text-primary-strong underline underline-offset-2">LICENSE-ENTERPRISE</a>
            <a href="https://github.com/RivicQ/rivicq-protocol/blob/main/LICENSE-NOTICE" className="text-primary-strong underline underline-offset-2">LICENSE-NOTICE</a>
            <Link href="/imprint" className="text-primary-strong underline underline-offset-2">Impressum</Link>
            <Link href="/docs/PRODUCT_OVERVIEW" className="text-primary-strong underline underline-offset-2">Product overview</Link>
            <a href="mailto:legal@rivicq.com" className="text-primary-strong underline underline-offset-2">legal@rivicq.com</a>
          </div>
        </div>
      </div>
    </div>
  );
}
