import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-accent text-on-accent hover:brightness-95',
  plain: 'border border-line bg-raised hover:bg-hover',
  quiet: 'text-quiet hover:bg-hover hover:text-ink',
};

const shapes = {
  label: 'px-2.5',
  icon: 'px-1.5',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof variants;
  shape?: keyof typeof shapes;
}

export function Button({ variant = 'plain', shape = 'label', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md font-medium transition-colors disabled:opacity-50 ${shapes[shape]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
