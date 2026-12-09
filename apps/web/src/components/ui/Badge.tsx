import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Variant =
  | 'neutral'
  | 'implemented'
  | 'experimental'
  | 'planned'
  | 'legacy'
  | 'demo'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'brand';

const variants: Record<Variant, string> = {
  neutral: 'border-line-strong bg-white/[0.04] text-muted',
  implemented: 'border-success/30 bg-success/[0.08] text-success',
  experimental: 'border-warning/30 bg-warning/[0.08] text-warning',
  planned: 'border-line-strong bg-white/[0.02] text-faint',
  legacy: 'border-danger/25 bg-danger/[0.06] text-danger/90',
  demo: 'border-primary/40 bg-primary/[0.12] text-primary-strong',
  success: 'border-success/30 bg-success/[0.08] text-success',
  warning: 'border-warning/30 bg-warning/[0.08] text-warning',
  danger: 'border-danger/30 bg-danger/[0.08] text-danger',
  info: 'border-info/30 bg-info/[0.08] text-info',
  brand: 'border-primary/40 bg-primary/[0.12] text-primary-strong',
};

export function Badge({
  children,
  variant = 'neutral',
  className,
  dot = false,
}: {
  children: ReactNode;
  variant?: Variant;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-2xs font-medium uppercase tracking-[0.06em]',
        variants[variant],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function StatusDot({ status, className }: { status: 'ok' | 'warn' | 'error' | 'idle'; className?: string }) {
  const color =
    status === 'ok' ? 'bg-success' : status === 'warn' ? 'bg-warning' : status === 'error' ? 'bg-danger' : 'bg-faint';
  return (
    <span className={cn('relative flex h-2 w-2', className)}>
      {status === 'ok' ? <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-30" /> : null}
      <span className={cn('relative inline-flex h-2 w-2 rounded-full', color)} />
    </span>
  );
}
