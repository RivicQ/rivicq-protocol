'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/shell/ThemeToggle';

interface MenuItem {
  href: string;
  label: string;
  description: string;
  external?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items?: MenuItem[];
  href?: string;
}

const navGroups: NavGroup[] = [
  {
    id: 'protocol',
    label: 'Protocol',
    items: [
      { href: '/architecture', label: 'Architecture', description: 'System layers, boundaries and trust relationships.' },
      { href: '/studio', label: 'Proof engine', description: 'Generate and verify cryptographic artifacts locally.' },
      { href: '/merkle', label: 'Commitments & Merkle', description: 'Build Poseidon trees and verify inclusion paths.' },
      { href: '/#protocol-flow', label: 'Privacy flow', description: 'Follow issuer, holder, proof and verifier stages.' },
    ],
  },
  {
    id: 'solutions',
    label: 'Solutions',
    items: [
      { href: '/use-cases', label: 'Use cases', description: 'Concrete verification moments and disclosure boundaries.' },
      { href: '/passport', label: 'Privacy Passport', description: 'Leveled credentials from pseudonymous to sovereign.' },
      { href: '/disclosure', label: 'Selective Disclosure', description: 'Reveal chosen claims, withhold everything else.' },
      { href: '/credentials', label: 'Credential Manager', description: 'Issue and inspect session-wallet credentials.' },
    ],
  },
  {
    id: 'developers',
    label: 'Developers',
    items: [
      { href: '/developers', label: 'Developer portal', description: 'Integration path, API model and production caveats.' },
      { href: '/api', label: 'API reference', description: 'Nineteen versioned verification endpoints.' },
      { href: '/playground', label: 'API playground', description: 'Send live requests and inspect real verdicts.' },
      { href: '/docs/SDK_GUIDE', label: 'SDK guide', description: 'Typed client methods and verification payloads.' },
      { href: '/benchmarks', label: 'Benchmarks', description: 'Core and browser timings with reproducible method.' },
    ],
  },
  { id: 'pricing', label: 'Pricing', href: '/pricing' },
  { id: 'architecture', label: 'Architecture', href: '/architecture' },
  { id: 'documentation', label: 'Documentation', href: '/docs' },
  {
    id: 'company',
    label: 'Company',
    items: [
      { href: 'https://rivicq.com', label: 'About RivicQ', description: 'RivicQ company and product portfolio.', external: true },
      { href: '/enterprise', label: 'Enterprise Console', description: 'Issuers, policies, disclosure, audit and API keys.' },
      { href: '/security', label: 'Security & Trust', description: 'Controls, evidence status and known limitations.' },
      { href: '/demo', label: 'Request a demo', description: 'Walk through the protocol with the guided demo.' },
      { href: 'mailto:security@rivicq.com', label: 'Contact', description: 'security@rivicq.com', external: true },
    ],
  },
];

export function MarketingNav() {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpenMenu(null);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const isActive = (href?: string) => {
    if (!href) return false;
    if (href.startsWith('http') || href.startsWith('mailto:')) return false;
    const clean = href.split('#')[0];
    return clean === '/' ? pathname === '/' : pathname === clean || pathname.startsWith(`${clean}/`);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-bg/88 backdrop-blur-2xl">
      <div ref={navRef} className="mx-auto flex h-[70px] max-w-[1440px] items-center gap-5 px-5 sm:px-8 xl:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="RivicQ Protocol home">
          <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={32} height={32} className="rounded-[7px]" />
          <span className="leading-none">
            <span className="block text-[16px] font-semibold tracking-[-0.02em] text-ink">RivicQ</span>
            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">Privacy Protocol</span>
          </span>
        </Link>

        <nav className="relative hidden items-center gap-0.5 xl:flex" aria-label="Primary navigation">
          {navGroups.map((group) => {
            if (!group.items) {
              return (
                <Link
                  key={group.id}
                  href={group.href ?? '/'}
                  className={cn(
                    'inline-flex h-9 items-center rounded-lg px-3 text-[12.5px] font-medium transition-colors',
                    isActive(group.href) ? 'text-ink' : 'text-muted hover:bg-surface-2/70 hover:text-ink',
                  )}
                >
                  {group.label}
                </Link>
              );
            }
            const expanded = openMenu === group.id;
            return (
              <div key={group.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(expanded ? null : group.id)}
                  aria-expanded={expanded}
                  aria-controls={`nav-${group.id}`}
                  aria-haspopup="true"
                  className={cn(
                    'inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[12.5px] font-medium transition-colors',
                    expanded || group.items.some((item) => isActive(item.href))
                      ? 'bg-surface-2/70 text-ink'
                      : 'text-muted hover:bg-surface-2/70 hover:text-ink',
                  )}
                >
                  {group.label}
                  <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
                </button>
                {expanded ? (
                  <div
                    id={`nav-${group.id}`}
                    className="absolute left-0 top-[calc(100%+10px)] w-[340px] overflow-hidden rounded-xl border border-line-strong bg-elevated p-2 shadow-2xl"
                  >
                    {group.items.map((item) => {
                      const external = item.external || item.href.startsWith('mailto:');
                      const content = (
                        <>
                          <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-ink">
                            {item.label}
                            {external ? <ArrowUpRight className="h-3 w-3 text-faint" aria-hidden="true" /> : null}
                          </span>
                          <span className="mt-1 block text-[11px] leading-relaxed text-faint">{item.description}</span>
                        </>
                      );
                      return external ? (
                        <a
                          key={item.href}
                          href={item.href}
                          target={item.href.startsWith('http') ? '_blank' : undefined}
                          rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
                          onClick={() => setOpenMenu(null)}
                          className="block rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-2"
                        >
                          {content}
                        </a>
                      ) : (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="block rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-2"
                        >
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/docs"
            className="hidden h-9 items-center rounded-lg px-3 text-[12.5px] font-medium text-muted transition-colors hover:text-ink lg:inline-flex"
          >
            Docs
          </Link>
          <ButtonLink href="/demo" variant="outline" size="sm" className="hidden sm:inline-flex">
            Request demo
          </ButtonLink>
          <ButtonLink href="/playground" variant="primary" size="sm" trailing={<ArrowUpRight />} className="hidden sm:inline-flex">
            Open playground
          </ButtonLink>
          <button
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:text-ink xl:hidden"
            aria-expanded={mobileOpen}
            aria-controls="marketing-mobile-nav"
            aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div id="marketing-mobile-nav" className="absolute inset-x-0 top-full max-h-[calc(100vh-70px)] overflow-y-auto border-t border-line bg-bg shadow-2xl xl:hidden">
          <div className="mx-auto max-w-[1440px] px-5 pb-8 pt-5 sm:px-8">
            <nav aria-label="Mobile navigation" className="space-y-5">
              {navGroups.map((group) => (
                <div key={group.id}>
                  {group.items ? (
                    <>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">{group.label}</div>
                      <div className="mt-2 grid gap-1 sm:grid-cols-2">
                        {group.items.map((item) => {
                          const external = item.external || item.href.startsWith('mailto:');
                          return external ? (
                            <a
                              key={item.href}
                              href={item.href}
                              target={item.href.startsWith('http') ? '_blank' : undefined}
                              rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
                              className="rounded-lg border border-line bg-surface/60 px-3 py-2.5 text-sm text-ink"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link
                              key={item.href}
                              href={item.href}
                              className="rounded-lg border border-line bg-surface/60 px-3 py-2.5 text-sm text-ink"
                            >
                              {item.label}
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <Link href={group.href ?? '/'} className="flex items-center justify-between border-b border-line pb-2 text-sm font-medium text-ink">
                      {group.label}
                      <ArrowUpRight className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              ))}
            </nav>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <ButtonLink href="/playground" variant="primary" size="lg" trailing={<ArrowUpRight />}>
                Open playground
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" size="lg">
                Request demo
              </ButtonLink>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
