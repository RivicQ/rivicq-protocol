'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  BookOpen,
  CircleUserRound,
  Code2,
  Eye,
  FileCode2,
  Fingerprint,
  Gauge,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  Layers,
  LockKeyhole,
  Menu,
  Network,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Workflow,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { WalletProvider } from '@/components/providers/WalletProvider';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  title: string;
}

const coreNav: NavItem[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, title: 'Overview' },
  { href: '/passport', label: 'Privacy Passport', icon: BadgeCheck, title: 'Privacy Passport' },
  { href: '/credentials', label: 'Credentials', icon: KeyRound, title: 'Credential Manager' },
  { href: '/disclosure', label: 'Selective Disclosure', icon: Eye, title: 'Selective Disclosure' },
  { href: '/studio', label: 'Proof Studio', icon: Workflow, title: 'Proof Studio' },
  { href: '/explorer', label: 'Verification Explorer', icon: ShieldCheck, title: 'Verification Explorer' },
  { href: '/merkle', label: 'Commitments & Merkle', icon: GitBranch, title: 'Commitments & Merkle' },
  { href: '/confidential', label: 'Confidential Lab', icon: LockKeyhole, title: 'Confidential Computing Lab' },
  { href: '/benchmarks', label: 'Benchmarks', icon: Gauge, title: 'Benchmarks' },
  { href: '/standards', label: 'Standards & Web3', icon: Network, title: 'Standards & Web3' },
  { href: '/playground', label: 'Proof Playground', icon: Code2, title: 'Proof Playground' },
  { href: '/developers', label: 'Developers', icon: BookOpen, title: 'Developer Portal' },
  { href: '/docs', label: 'Documentation', icon: FileCode2, title: 'Documentation' },
  { href: '/security', label: 'Security & Trust', icon: ShieldCheck, title: 'Security & Trust' },
  { href: '/settings', label: 'Settings', icon: SlidersHorizontal, title: 'Settings' },
];

const moreNav: NavItem[] = [
  { href: '/identity', label: 'Identity Workbench', icon: Fingerprint, title: 'Identity Workbench' },
  { href: '/demo', label: 'Guided Demo', icon: PlayCircle, title: 'Guided Demo' },
  { href: '/architecture', label: 'Architecture', icon: Layers, title: 'Architecture Explorer' },
  { href: '/account', label: 'Account Centre', icon: CircleUserRound, title: 'Account & Privacy' },
  { href: '/api', label: 'API Reference', icon: Code2, title: 'API Reference' },
  { href: '/enterprise', label: 'Enterprise Console', icon: Building2, title: 'Enterprise Console' },
  { href: '/pricing', label: 'Enterprise Pricing', icon: Tag, title: 'Enterprise Pricing' },
];

const allNav = [...coreNav, ...moreNav];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`) || (href === '/docs' && pathname.startsWith('/docs'));
}

function activeItem(pathname: string): NavItem | undefined {
  return allNav.find((item) => isActive(pathname, item.href));
}

function NavLink({ item, pathname, onNavigate }: { item: NavItem; pathname: string; onNavigate?: () => void }) {
  const Icon = item.icon;
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
        active
          ? 'bg-primary/12 text-ink ring-1 ring-inset ring-primary/25'
          : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0 transition-colors', active ? 'text-primary-strong' : 'text-faint group-hover:text-muted')} />
      <span className="truncate">{item.label}</span>
      {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary-strong" aria-hidden="true" /> : null}
    </Link>
  );
}

function SidebarContent({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-line px-4">
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5" aria-label="RivicQ Protocol home">
          <img src="/brand/rivicq-logo.svg" alt="RivicQ" width={30} height={30} className="rounded-md" />
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-[-0.01em] text-ink">RivicQ Protocol</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-faint">Controlled pilot</span>
          </span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Workspace</div>
        <nav className="space-y-0.5" aria-label="Primary navigation">
          {coreNav.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </nav>

        <div className="mt-5 border-t border-line px-2 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
          Platform &amp; trust
        </div>
        <nav className="space-y-0.5" aria-label="Platform navigation">
          {moreNav.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </nav>
      </div>

      <div className="border-t border-line p-3">
        <div className="rounded-xl border border-line bg-surface-2/60 p-3">
          <div className="flex items-center gap-2 text-2xs font-semibold text-ink">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            Controlled pilot scope
          </div>
          <p className="mt-1.5 text-2xs leading-relaxed text-muted">
            Real cryptography, synthetic data, public demo issuer keys. Not an independent audit.
          </p>
          <Link
            href="/security"
            onClick={onNavigate}
            className="mt-2 inline-flex items-center gap-1 text-2xs font-medium text-primary-strong hover:underline"
          >
            Security boundaries <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  footer,
  homeNav,
  homeFooter,
}: {
  children: ReactNode;
  footer?: ReactNode;
  homeNav?: ReactNode;
  homeFooter?: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = activeItem(pathname);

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

  if (pathname.startsWith('/enterprise')) {
    return <div className="relative z-10 min-h-screen">{children}</div>;
  }

  if (pathname === '/' && homeNav && homeFooter) {
    return (
      <WalletProvider>
        <div className="relative z-10 min-h-screen">
          {homeNav}
          <main id="main" className="relative z-10">
            {children}
          </main>
          {homeFooter}
        </div>
      </WalletProvider>
    );
  }

  return (
    <WalletProvider>
    <div className="relative z-10 min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-line bg-elevated/90 backdrop-blur-xl lg:block">
        <SidebarContent pathname={pathname} />
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
          <div id="mobile-navigation" className="absolute inset-y-0 left-0 w-[280px] border-r border-line bg-elevated shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted hover:text-ink"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent pathname={pathname} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:text-ink lg:hidden"
              aria-label="Open navigation"
              aria-controls="mobile-navigation"
              aria-expanded={open}
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex items-center gap-2 text-xs">
                <li>
                  <Link href="/" className="text-faint transition-colors hover:text-muted">
                    Workspace
                  </Link>
                </li>
                <li aria-hidden="true" className="text-line-strong">/</li>
                <li className="truncate font-medium text-ink" aria-current="page">
                  {current?.title ?? 'RivicQ Protocol'}
                </li>
              </ol>
            </nav>

            <div className="ml-auto flex items-center gap-1.5">
              <ThemeToggle />
              <Link
                href="/docs"
                className="hidden h-8 items-center rounded-lg border border-transparent px-2.5 text-xs font-medium text-muted transition-colors hover:border-line hover:bg-surface-2 hover:text-ink sm:inline-flex"
              >
                Docs
              </Link>
              <a
                href="https://github.com/RivicQ/rivicq-protocol"
                target="_blank"
                rel="noreferrer"
                className="hidden h-8 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-medium text-muted transition-colors hover:border-line hover:bg-surface-2 hover:text-ink md:inline-flex"
              >
                <Code2 className="h-3.5 w-3.5" /> GitHub <ArrowUpRight className="h-3 w-3" />
              </a>
              <Link
                href="/account"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                aria-label="Account and privacy"
              >
                <CircleUserRound className="h-4 w-4" />
              </Link>
              <ButtonLink href="/demo" variant="primary" size="sm" trailing={<ArrowUpRight />} className="ml-1">
                Open demo
              </ButtonLink>
            </div>
          </div>
        </header>

        <main id="main" className="relative z-10">
          {children}
        </main>
        {footer}
      </div>
    </div>
    </WalletProvider>
  );
}
