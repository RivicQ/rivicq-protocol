import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const groups = [
  {
    title: 'Product',
    links: [
      { href: '/architecture', label: 'Protocol' },
      { href: '/enterprise', label: 'Enterprise Console' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/passport', label: 'Privacy Passport' },
      { href: '/studio', label: 'Proof Engine' },
      { href: '/disclosure', label: 'Selective Disclosure' },
      { href: '/explorer', label: 'Verification' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/docs/SDK_GUIDE', label: 'SDK' },
      { href: '/api', label: 'API' },
      { href: '/docs', label: 'Documentation' },
      { href: 'https://github.com/RivicQ/rivicq-protocol', label: 'GitHub', external: true },
      { href: '/playground', label: 'Playground' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '/architecture', label: 'Architecture' },
      { href: '/security', label: 'Security' },
      { href: '/standards', label: 'Standards' },
      { href: '/docs', label: 'Technical guides' },
      { href: 'https://rivicq.github.io/rivicq-protocol/', label: 'Hosted docs', external: true },
      { href: '/benchmarks', label: 'Benchmarks' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: 'https://rivicq.com', label: 'About RivicQ', external: true },
      { href: 'https://rivicq.github.io/RivicQ_CSPM_EaaS/', label: 'CSPM & EaaS', external: true },
      { href: 'mailto:security@rivicq.com', label: 'Contact', external: true },
      { href: '/demo', label: 'Request Demo' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal', label: 'Privacy' },
      { href: '/legal', label: 'Terms' },
      { href: '/legal', label: 'Licensing' },
      { href: '/imprint', label: 'Imprint' },
    ],
  },
] as const;

export function MarketingFooter() {
  return (
    <footer className="relative z-10 mt-24 border-t border-line bg-elevated/50">
      <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 xl:px-10">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_repeat(5,0.72fr)]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label="RivicQ Protocol home">
              <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={30} height={30} className="rounded-md" />
              <span>
                <span className="block text-sm font-semibold tracking-[-0.01em] text-ink">RivicQ Protocol</span>
                <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.15em] text-faint">Privacy infrastructure</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-muted">
              Privacy-preserving verification infrastructure for the digital economy. Prove what needs to be verified;
              reveal only what needs to be known.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[10px] text-faint">
              <span className="rounded-full border border-line px-2 py-0.5">v0.2.0-pilot.1</span>
              <span className="rounded-full border border-line px-2 py-0.5">Controlled pilot</span>
            </div>
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">{group.title}</div>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={`${group.title}-${link.label}`}>
                    {'external' in link && link.external ? (
                      <a
                        href={link.href}
                        target={link.href.startsWith('http') ? '_blank' : undefined}
                        rel={link.href.startsWith('http') ? 'noreferrer' : undefined}
                        className="inline-flex items-center gap-1 text-xs text-muted transition-colors hover:text-ink"
                      >
                        {link.label}
                        <ArrowUpRight className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <Link href={link.href} className="text-xs text-muted transition-colors hover:text-ink">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-warning/20 bg-warning/[0.035] px-4 py-3 text-[11px] leading-relaxed text-muted">
          <span className="font-semibold text-warning">Verification scope.</span> A valid proof establishes a formally
          defined statement under stated assumptions. It does not prove arbitrary real-world truth, source-data accuracy or
          application security. Demo issuers are public and confer no identity assurance. This controlled pilot has not
          undergone an independent third-party audit.
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <div>© 2024–2026 RivicQ GmbH i.G. Protocol core and platform are MIT licensed.</div>
          <div className="flex flex-wrap gap-4">
            <Link href="/legal" className="hover:text-muted">Legal</Link>
            <a href="mailto:security@rivicq.com" className="hover:text-muted">security@rivicq.com</a>
            <a href="https://rivicq.com" className="hover:text-muted">rivicq.com</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
