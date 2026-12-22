import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'rounded-full border border-transparent bg-primary text-primary-foreground hover:bg-honey/80',
        secondary: 'rounded-full border border-transparent bg-secondary text-secondary-foreground hover:bg-neutral-200',
        outline: 'rounded-full border border-neutral-300 bg-white text-ink hover:border-ink',
        ghost: 'rounded-full border-none bg-transparent text-ink hover:bg-neutral-100',
        destructive: 'rounded-full border border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90',
        dark: 'rounded-full border border-transparent bg-ink text-white hover:bg-ink-soft',
        'outline-light': 'rounded-full border border-white/25 bg-transparent text-white hover:bg-white/10',
      },
      size: {
        default: 'h-11 px-5 py-2 text-sm md:h-10',
        sm: 'h-10 px-4 text-sm md:h-9',
        lg: 'h-12 px-8 text-base',
        icon: 'h-11 w-11 rounded-full md:h-10 md:w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export const Button = forwardRef(function Button({ className, variant, size, asChild = false, ...props }, ref) {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />;
});

export { buttonVariants };
