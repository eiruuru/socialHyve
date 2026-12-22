import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A line that opens to show more. */
export function Disclosure({ label, className, summaryClassName, children }) {
  return (
    <details className={cn('group/more', className)}>
      <summary className={cn('flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden', summaryClassName)}>
        {label}
        <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-150 group-open/more:rotate-180" aria-hidden />
      </summary>
      {children}
    </details>
  );
}
