'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Code2, Menu, UserRound, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/Button';

const navItems = [
  { href: '/', label: 'Overview' },
  { href: '/architecture', label: 'Architecture' },
  { href: '/studio', label: 'Proof Studio' },
  { href: '/explorer', label: 'Verification' },
  { href: '/merkle', label: 'Commitments' },
  { href: '/identity', label: 'Identity' },
  { href: '/passport', label: 'Passport' },
  { href: '/confidential', label: 'Arcium Lab' },
  { href: '/standards', label: 'Standards' },
  { href: '/developers', label: 'Developers' },
  { href: '/playground', label: 'API' },
  { href: '/docs', label: 'Docs' },
  { href: '/security', label: 'Security' },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function TopNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-5">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="RivicQ Protocol home">
          {/* Official RivicQ logo, unaltered. */}
          <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={30} height={30} className="rounded-[7px]" />
          <span className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">RivicQ</span>
            <span className="hidden text-[11px] font-medium uppercase tracking-[0.16em] text-muted sm:inline">Protocol</span>
          </span>
          <span className="hidden rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary-strong md:inline">
            v0.2.0 pilot
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          <a
            href="https://github.com/RivicQ/rivicq-protocol"
            target="_blank"
            rel="noreferrer"
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-medium text-muted transition-colors hover:bg-white/[0.04] hover:text-ink sm:inline-flex"
          >
            <Code2 className="h-3.5 w-3.5" />
            GitHub
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <Link
            href="/account"
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-muted transition-colors hover:bg-white/[0.04] hover:text-ink',
              pathname.startsWith('/account') && 'border-line-strong bg-white/[0.04] text-ink',
            )}
            aria-label="Account centre"
          >
            <UserRound className="h-4 w-4" />
          </Link>
          <ButtonLink href="/demo" variant="primary" size="sm" trailing={<ArrowUpRight />}>
            Open demo
          </ButtonLink>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/[0.04] hover:text-ink xl:hidden"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label="Toggle navigation"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="hidden border-t border-line/60 xl:block">
        <nav className="mx-auto flex max-w-[1280px] items-center gap-0.5 overflow-x-auto px-4" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex h-10 shrink-0 items-center px-3 text-xs font-medium transition-colors',
                  active ? 'text-ink' : 'text-muted hover:text-ink',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
                {active ? <span className="absolute inset-x-2 bottom-0 h-px bg-primary" /> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {open ? (
        <div id="mobile-navigation" className="border-t border-line bg-bg/98 px-5 pb-5 pt-3 xl:hidden">
          <nav className="grid grid-cols-2 gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-3 py-2.5 text-sm',
                    active ? 'bg-primary/12 text-primary-strong' : 'text-muted hover:bg-white/[0.04] hover:text-ink',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              aria-current={pathname.startsWith('/account') ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3 py-2.5 text-sm',
                pathname.startsWith('/account')
                  ? 'bg-primary/12 text-primary-strong'
                  : 'text-muted hover:bg-white/[0.04] hover:text-ink',
              )}
            >
              Account centre
            </Link>
            <a
              href="https://github.com/RivicQ/rivicq-protocol"
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="col-span-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-white/[0.04] hover:text-ink"
            >
              <Code2 className="h-4 w-4" /> GitHub repository
              <ArrowUpRight className="ml-auto h-3.5 w-3.5" />
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
