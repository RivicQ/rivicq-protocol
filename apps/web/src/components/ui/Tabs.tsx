'use client';

import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  badge?: string;
}

export function Tabs({
  items,
  active,
  onChange,
  className,
  size = 'md',
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      aria-label="Sections"
      className={cn('flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1', className)}
    >
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={selected}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-2xs' : 'h-8 px-3 text-xs',
              selected
                ? 'bg-primary/15 text-primary-strong shadow-[inset_0_0_0_1px_rgba(124,92,255,0.25)]'
                : 'text-muted hover:bg-white/[0.04] hover:text-ink',
            )}
          >
            {item.label}
            {item.badge ? (
              <span className="rounded-full border border-line-strong px-1.5 text-[9px] uppercase tracking-[0.06em] text-faint">
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
