import { Plus } from 'lucide-react';

/** Questions that open in place. Each answer is a string or a list of them. */
export function Questions({ items, open = false, headingLevel: Heading = 'h3' }) {
  return (
    <div className="divide-y divide-neutral-300 border-y border-neutral-300">
      {items.map(({ q, a, steps }) => (
        <details key={q} open={open} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
            <Heading className="font-display text-lg font-semibold md:text-xl">{q}</Heading>
            <Plus className="h-5 w-5 shrink-0 transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
          </summary>
          <div className="max-w-prose space-y-3 pb-6 leading-relaxed text-neutral-700">
            {[].concat(a || []).map((text) => <p key={text}>{text}</p>)}
            {steps ? <ol className="list-decimal space-y-1.5 pl-5">{steps.map((step) => <li key={step}>{step}</li>)}</ol> : null}
          </div>
        </details>
      ))}
    </div>
  );
}
