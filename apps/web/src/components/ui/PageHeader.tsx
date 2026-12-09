import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  badge,
  className,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('border-b border-line pb-6', className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          {kicker ? (
            <div className="mb-2.5 flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.14em] text-primary-strong">
              {kicker}
              {badge}
            </div>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[28px]">{title}</h1>
          {description ? <p className="mt-2.5 text-sm leading-relaxed text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function Section({
  title,
  description,
  children,
  action,
  className,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn('space-y-4', className)}>
      {title ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-[-0.01em] text-ink">{title}</h2>
            {description ? <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'brand';
}) {
  const color =
    tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : tone === 'brand' ? 'text-primary-strong' : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-surface/80 px-4 py-3.5">
      <div className="text-2xs font-medium uppercase tracking-[0.1em] text-faint">{label}</div>
      <div className={cn('mt-1.5 text-xl font-semibold tabular tracking-[-0.02em]', color)}>{value}</div>
      {hint ? <div className="mt-1 text-2xs leading-relaxed text-muted">{hint}</div> : null}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-white/[0.01] px-6 py-14 text-center">
      <div className="text-sm font-medium text-ink">{title}</div>
      {description ? <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
