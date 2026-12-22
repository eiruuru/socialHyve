import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef(function Input({ className, type = 'text', ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-11 w-full md:h-10 rounded-hyve-sm border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-500 focus-visible:border-honey-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
});
