'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  FileKey2,
  Fingerprint,
  Gauge,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ScanFace,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { Badge } from '@/components/ui/Badge';
import { useEnterprise } from './EnterpriseProvider';
import { ROLE_LABELS } from './types';

const navItems = [
  { href: '/enterprise', label: 'Overview', icon: LayoutDashboard },
  { href: '/enterprise/issuers', label: 'Issuers', icon: Fingerprint },
  { href: '/enterprise/policies', label: 'Policies', icon: ListChecks },
  { href: '/enterprise/verifiers', label: 'Verifiers', icon: ScanFace },
  { href: '/enterprise/credentials', label: 'Credentials', icon: FileKey2 },
  { href: '/enterprise/verify', label: 'Verify', icon: ShieldCheck },
  { href: '/enterprise/audit', label: 'Audit', icon: ScrollText },
  { href: '/enterprise/compliance', label: 'Compliance', icon: ClipboardCheck },
  { href: '/enterprise/api-keys', label: 'API keys', icon: KeyRound },
  { href: '/enterprise/team', label: 'Team', icon: Users },
  { href: '/enterprise/settings', label: 'Settings', icon: Building2 },
];

export function EnterpriseShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, session, signOut } = useEnterprise();

  const active = (href: string) => (href === '/enterprise' ? pathname === '/enterprise' : pathname.startsWith(href));

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="RivicQ Protocol home">
            <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={30} height={30} className="rounded-md" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-[-0.01em] text-ink">RivicQ Enterprise</span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-faint sm:block">Privacy verification control plane</span>
            </span>
          </Link>
          <Badge variant="warning" className="ml-1 hidden md:inline-flex">
            Controlled pilot
          </Badge>

          <div className="ml-auto flex items-center gap-1.5">
            {status === 'authenticated' && session ? (
              <>
                <div className="mr-1 hidden text-right lg:block">
                  <div className="text-2xs font-medium text-ink">{session.organization.name}</div>
                  <div className="text-[10px] text-faint">
                    {session.user.email} · {ROLE_LABELS[session.user.role]}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : null}
            <ThemeToggle />
            <Link
              href="/"
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink sm:inline-flex"
            >
              rivicq.com <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {status === 'authenticated' && session ? (
          <nav aria-label="Enterprise console" className="mx-auto max-w-[1400px] overflow-x-auto px-4 sm:px-6">
            <ul className="flex min-w-max items-center gap-1 pb-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active(item.href) ? 'page' : undefined}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                        active(item.href)
                          ? 'bg-primary/12 text-ink ring-1 ring-inset ring-primary/25'
                          : 'text-muted hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </header>

      <main id="main" className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="mx-auto max-w-[1400px] border-t border-line px-4 py-5 text-2xs text-faint sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Controlled pilot — not independently audited; no production SLA.</span>
          <Link href="/security" className="hover:text-ink">Security boundaries</Link>
          <Link href="/docs" className="hover:text-ink">Documentation</Link>
          <Link href="/pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/legal" className="hover:text-ink">Legal</Link>
          <span className="inline-flex items-center gap-1">
            <Gauge className="h-3 w-3" /> All requests are no-store and noindex.
          </span>
        </div>
      </footer>
    </div>
  );
}
