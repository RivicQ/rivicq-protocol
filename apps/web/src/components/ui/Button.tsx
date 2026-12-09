import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-white border border-primary/60 hover:bg-primary-strong hover:border-primary-strong shadow-[0_6px_24px_-10px_rgba(130,81,243,0.72)]',
  secondary:
    'bg-surface-2 text-ink border border-line-strong hover:border-faint hover:bg-[#191926]',
  outline:
    'bg-transparent text-ink border border-line-strong hover:border-primary/60 hover:text-primary-strong',
  ghost: 'bg-transparent text-muted border border-transparent hover:text-ink hover:bg-white/[0.04]',
  danger: 'bg-danger/10 text-danger border border-danger/40 hover:bg-danger/20',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-[38px] px-4 text-[13px] rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  trailing?: ReactNode;
}

export function Button({ variant = 'secondary', size = 'md', icon, trailing, className, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center justify-center font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {icon ? <span className="shrink-0 [&_svg]:h-4 [&_svg]:w-4">{icon}</span> : null}
      {children}
      {trailing ? <span className="shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5">{trailing}</span> : null}
    </button>
  );
}
