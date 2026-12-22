import { cn } from '@/lib/utils';

export function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      className={cn(
        'flex h-11 w-full md:h-10 rounded-hyve-sm border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-500 focus-visible:border-honey-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}
