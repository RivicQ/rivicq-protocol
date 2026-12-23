import type { Metadata } from 'next';
import Link from 'next/link';
import { Scale } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Impressum (Legal Notice)',
  description:
    'Provider information for RivicQ Protocol pursuant to § 5 DDG: RivicQ GmbH i.G., Berlin, Germany.',
};

export default function ImprintPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Scale className="h-3.5 w-3.5" /> Impressum
          </>
        }
        badge={<Badge variant="warning">Draft</Badge>}
        title="Legal notice and provider information"
        description="Information pursuant to § 5 of the German Digital Services Act (DDG) and § 18(2) of the Interstate Media Treaty (MStV). This page is a development draft, not a completed legal notice."
      />

      <div className="mt-6 space-y-8">
        <Callout variant="warning" title="Draft — not yet legally complete">
          RivicQ GmbH i.G. is in formation (<span className="mono">in Gründung</span>). A complete German Impressum
          requires a full postal address, the managing director(s), the register court and HRB number, and a VAT ID where
          applicable. These details must be completed before this page is published or the service is offered
          commercially.
        </Callout>

        <Section title="Provider">
          <div className="rounded-xl border border-line bg-surface/60 p-4">
            <div className="text-sm font-semibold text-ink">RivicQ GmbH i.G.</div>
            <div className="mt-1 text-xs leading-relaxed text-muted">
              Berlin
              <br />
              Germany
            </div>
            <div className="mono mt-2 text-[10.5px] text-faint">
              Full postal address (street and postal code) to be added.
            </div>
          </div>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Contact">
            <ul className="space-y-2 text-xs leading-relaxed text-muted">
              <li>
                Legal: <a href="mailto:legal@rivicq.com" className="text-primary-strong underline underline-offset-2">legal@rivicq.com</a>
              </li>
              <li>
                General and product: <a href="mailto:contact@rivicq.com" className="text-primary-strong underline underline-offset-2">contact@rivicq.com</a>
              </li>
              <li>
                Security: <a href="mailto:security@rivicq.com" className="text-primary-strong underline underline-offset-2">security@rivicq.com</a>
              </li>
            </ul>
          </Section>
          <Section title="Representation">
            <ul className="space-y-2 text-xs leading-relaxed text-muted">
              <li>Managing director(s): to be completed upon notarisation and entry.</li>
              <li>Responsible for content pursuant to § 18(2) MStV: name and address to be completed.</li>
            </ul>
          </Section>
        </div>

        <Section title="Register and tax details">
          <ul className="space-y-2 text-xs leading-relaxed text-muted">
            <li>
              Commercial register: not yet registered — <span className="mono">i.G. (in Gründung)</span>. Register court and
              HRB number to be added following entry.
            </li>
            <li>VAT identification number pursuant to § 27a UStG: to be added after allocation.</li>
            <li>Registered office and place of jurisdiction: Berlin, Germany.</li>
          </ul>
        </Section>

        <Section title="Consumer dispute resolution">
          <p className="text-xs leading-relaxed text-muted">
            RivicQ GmbH i.G. is not obliged and does not currently agree to participate in dispute resolution proceedings
            before a consumer arbitration board (<span className="mono">Verbraucherschlichtungsstelle</span>) within the
            meaning of the German Consumer Dispute Resolution Act (VSBG).
          </p>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Liability for content">
            <p className="text-xs leading-relaxed text-muted">
              As a service provider, we are responsible for our own content on these pages in accordance with § 7(1) DDG.
              Under §§ 8–10 DDG, however, we are not obliged to monitor transmitted or stored third-party information or
              to investigate circumstances that indicate unlawful activity. Obligations to remove or block the use of
              information under general law remain unaffected. Liability in this respect is only possible from the point
              in time at which we become aware of a concrete infringement. Upon becoming aware of corresponding
              infringements, we will remove such content without undue delay.
            </p>
          </Section>
          <Section title="Liability for links">
            <p className="text-xs leading-relaxed text-muted">
              Our website contains links to external third-party websites. We have no influence over their content and
              therefore cannot assume any liability for it. The respective provider or operator of the linked pages is
              always responsible for their content. Linked pages were checked for possible legal violations at the time of
              linking; unlawful content was not recognisable at that time. Permanent monitoring of linked pages is not
              reasonable without concrete evidence of an infringement. Upon becoming aware of legal violations, we will
              remove such links without undue delay.
            </p>
          </Section>
        </div>

        <Section title="Copyright and licensing">
          <p className="text-xs leading-relaxed text-muted">
            The content and works created by the site operators on these pages are subject to copyright. The software
            licensing of the RivicQ Protocol platform and the proprietary legacy modules is documented on the{' '}
            <Link href="/legal" className="text-primary-strong underline underline-offset-2">
              Licensing &amp; Legal
            </Link>{' '}
            page. Third-party product names remain the property of their respective owners.
          </p>
        </Section>

        <div className="rounded-xl border border-line bg-surface/50 p-4 text-2xs leading-relaxed text-faint">
          This page is maintained as part of the RivicQ Protocol controlled pilot (v0.2.0-pilot.1). It will be replaced
          by the final, legally reviewed Impressum before commercial launch.
        </div>
      </div>
    </div>
  );
}
