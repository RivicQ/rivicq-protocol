import Link from 'next/link';

const columns = [
  {
    title: 'Product',
    links: [
      { href: '/', label: 'Overview' },
      { href: '/studio', label: 'Proof Studio' },
      { href: '/explorer', label: 'Verification Explorer' },
      { href: '/merkle', label: 'Commitments & Merkle' },
      { href: '/credentials', label: 'Credential Manager' },
      { href: '/disclosure', label: 'Selective Disclosure' },
      { href: '/identity', label: 'Identity Workbench' },
      { href: '/passport', label: 'Privacy Passport' },
      { href: '/confidential', label: 'Arcium Lab (Research)' },
      { href: '/standards', label: 'Standards & Web3' },
      { href: '/demo', label: 'Guided Demo' },
      { href: '/benchmarks', label: 'Benchmarks' },
      { href: '/settings', label: 'Settings' },
      { href: '/architecture', label: 'Architecture Explorer' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/developers', label: 'Developer Portal' },
      { href: '/api', label: 'API Reference' },
      { href: '/playground', label: 'API Playground' },
      { href: '/docs/API_REFERENCE', label: 'API Reference' },
      { href: '/docs/STANDARDS_INTEGRATION', label: 'Standards Integration' },
      { href: '/docs/SDK_GUIDE', label: 'SDK Guide' },
      { href: '/docs/PRIVACY_PASSPORT', label: 'Privacy Passport Spec' },
      { href: '/docs/ARCIUM_CONFIDENTIAL_COMPUTE', label: 'Confidential Compute' },
      { href: '/docs/PROTOCOL_DEPLOYMENT', label: 'Deployment' },
      { href: '/docs/RELEASE_NOTES', label: 'Release Notes' },
      { href: 'https://rivicq.github.io/rivicq-protocol/', label: 'Hosted docs (GitHub Pages)' },
    ],
  },
  {
    title: 'Trust',
    links: [
      { href: '/security', label: 'Security & Trust' },
      { href: '/docs/SECURITY_MODEL', label: 'Security Model' },
      { href: '/docs/THREAT_MODEL', label: 'Threat Model' },
      { href: '/docs/KNOWN_LIMITATIONS', label: 'Known Limitations' },
      { href: '/docs/PROTOCOL_AUDIT', label: 'Protocol Audit' },
      { href: '/docs/GO_LIVE_CHECKLIST', label: 'Go-Live Checklist' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: '/docs/PRODUCT_OVERVIEW', label: 'Product Overview' },
      { href: '/docs/PROTOCOL_ARCHITECTURE', label: 'Architecture' },
      { href: '/docs/FEATURE_IMPLEMENTATION_MATRIX', label: 'Feature Matrix' },
      { href: '/docs/PRODUCT_ROADMAP', label: 'Roadmap' },
      { href: '/legal', label: 'Licensing & Legal' },
      { href: 'https://rivicq.github.io/RivicQ_CSPM_EaaS/', label: 'CSPM & EaaS (separate product)' },
      { href: 'https://github.com/RivicQ/rivicq-protocol', label: 'GitHub' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative z-10 mt-20 border-t border-line bg-elevated/60">
      <div className="mx-auto max-w-[1280px] px-5 py-12">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_repeat(4,1fr)]">
          <div>
            <div className="flex items-center gap-2.5">
              <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={26} height={26} className="rounded-md" />
              <div className="text-sm font-semibold text-ink">RivicQ Protocol</div>
            </div>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted">
              Privacy-preserving verification infrastructure for the quantum era. Cryptographically precise,
              transparently documented, and honest about its limits.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-2xs text-faint">
              <span className="rounded-full border border-line px-2 py-0.5">v0.2.0-pilot.1 · Controlled Pilot</span>
              <span className="rounded-full border border-line px-2 py-0.5">No external audit yet</span>
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <div className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{column.title}</div>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.href.startsWith('http') ? (
                      <a href={link.href} target="_blank" rel="noreferrer" className="text-xs text-muted transition-colors hover:text-ink">
                        {link.label}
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

        <div className="mt-12 rounded-lg border border-warning/20 bg-warning/[0.04] px-4 py-3 text-2xs leading-relaxed text-muted">
          <span className="font-semibold text-warning">Verification scope.</span> Zero-knowledge proofs demonstrate a
          formally defined statement under stated assumptions. They do not prove arbitrary real-world claims, the
          correctness of external data, or the security of an entire application. Demo flows use synthetic data; demo issuer and enclave keys are public by design. Confidential compute is a local research simulation, not the Arcium network. This release has not undergone an independent third-party security audit.
          The legacy <span className="mono">crosschain-hub</span> prototype is retained for history and is not part of
          the verified product surface.
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-6 text-2xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <div>© 2024–2026 RivicQ GmbH i.G. Protocol core and platform are MIT licensed. Legacy enterprise modules are proprietary.</div>
          <div className="flex gap-4">
            <Link href="/legal" className="hover:text-muted">Licensing</Link>
            <Link href="/imprint" className="hover:text-muted">Imprint</Link>
            <a href="mailto:security@rivicq.com" className="hover:text-muted">security@rivicq.com</a>
            <a href="https://rivicq.com" className="hover:text-muted">rivicq.com</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
