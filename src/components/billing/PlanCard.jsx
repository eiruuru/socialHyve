import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** One plan. `children` is its button. */
export function PlanCard({ plan, headingLevel: Heading = 'h2', children }) {
  return (
    <section className={cn('flex flex-col rounded-[24px] p-6 md:p-8', plan.highlighted ? 'bg-honey' : 'border border-neutral-200 bg-white')}>
      <Heading className="font-display text-2xl font-semibold">{plan.name}</Heading>
      <p className={cn('mt-1', plan.highlighted ? 'text-ink' : 'text-neutral-600')}>{plan.description}</p>
      <p className="mt-6 flex items-baseline gap-2">
        <span className="font-display text-6xl font-bold tracking-tight">${plan.price}</span>
        <span className="font-semibold">a month</span>
      </p>
      <ul className="mb-8 mt-6 flex-1 space-y-2.5">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3">
            <Check className="mt-1 h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden />
            {feature}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
