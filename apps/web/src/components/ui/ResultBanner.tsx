import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { cn, formatMs } from '@/lib/utils';

export function ResultBanner({
  valid,
  title,
  reason,
  durationMs,
  engine,
  className,
}: {
  valid: boolean | null;
  title?: string;
  reason?: string;
  durationMs?: number;
  engine?: string;
  className?: string;
}) {
  if (valid === null) {
    return (
      <div className={cn('flex items-center gap-2 rounded-lg border border-line-strong bg-white/[0.02] px-3.5 py-2.5 text-xs text-muted', className)}>
        <Clock3 className="h-4 w-4" />
        Awaiting verification
      </div>
    );
  }
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3.5 py-2.5 text-xs',
        valid ? 'border-success/30 bg-success/[0.07]' : 'border-danger/30 bg-danger/[0.07]',
        className,
      )}
      role="status"
    >
      {valid ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-danger" />}
      <span className={cn('font-semibold', valid ? 'text-success' : 'text-danger')}>
        {title ?? (valid ? 'Verification passed' : 'Verification failed')}
      </span>
      {reason ? <span className="text-muted">{reason}</span> : null}
      <span className="ml-auto flex items-center gap-3 text-2xs text-faint">
        {engine ? <span>{engine}</span> : null}
        {typeof durationMs === 'number' ? <span className="tabular">{formatMs(durationMs)}</span> : null}
      </span>
    </div>
  );
}
