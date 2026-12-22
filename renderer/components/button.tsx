import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-accent text-on-accent hover:brightness-95',
  plain: 'border border-line bg-raised hover:bg-hover',
  quiet: 'text-quiet hover:bg-hover hover:text-ink',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof variants;
}

export function Button({ variant = 'plain', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
