import { cn } from '@/lib/utils';

const OPTIONS = [['feed', 'Post'], ['reels', 'Reel'], ['stories', 'Story']];

export function PlacementPicker({ value, onChange }) {
  return (
    <div role="group" aria-label="Kind of post" className="inline-flex gap-1 rounded-full border border-neutral-200 bg-white p-1">
      {OPTIONS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn('h-10 rounded-full px-5 text-sm font-semibold transition-colors md:h-9', value === id ? 'bg-ink text-white' : 'text-neutral-600 hover:text-ink')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
