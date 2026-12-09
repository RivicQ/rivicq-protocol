import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Variant = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const styles: Record<Variant, { box: string; icon: ReactNode }> = {
  info: { box: 'border-info/25 bg-info/[0.06] text-info', icon: <Info className="h-4 w-4" /> },
  success: { box: 'border-success/25 bg-success/[0.06] text-success', icon: <CheckCircle2 className="h-4 w-4" /> },
  warning: { box: 'border-warning/30 bg-warning/[0.07] text-warning', icon: <AlertTriangle className="h-4 w-4" /> },
  danger: { box: 'border-danger/30 bg-danger/[0.07] text-danger', icon: <XCircle className="h-4 w-4" /> },
  neutral: { box: 'border-line-strong bg-white/[0.03] text-muted', icon: <ShieldAlert className="h-4 w-4" /> },
};

export function Callout({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: Variant;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const style = styles[variant];
  return (
    <div className={cn('rounded-lg border px-4 py-3', style.box, className)}>
      <div className="flex gap-2.5">
        <span className="mt-0.5 shrink-0">{style.icon}</span>
        <div className="min-w-0">
          {title ? <div className="text-xs font-semibold text-ink">{title}</div> : null}
          {children ? <div className={cn('text-xs leading-relaxed', title ? 'mt-1 text-muted' : 'text-inherit')}>{children}</div> : null}
        </div>
      </div>
    </div>
  );
}
