import { PostImage } from '@/features/posts/PostImage';
import { STAGES } from '@/features/posts/postStage';
import { cn } from '@/lib/utils';

/** The way a post goes, from draft to published. Each step shows what is in it and opens it. */
export function StagePath({ stages, groups, value, onChange }) {
  return (
    <div role="group" aria-label="Stage" className={cn('grid grid-cols-3 gap-1.5', stages.length === 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-5')}>
      {stages.map((stage) => {
        const posts = groups[stage];
        const active = stage === value;
        return (
          <button
            key={stage}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(stage)}
            className={cn(
              'flex min-w-0 flex-col justify-between gap-1.5 rounded-[14px] px-3 py-2.5 lg:min-h-[72px] text-left transition-colors duration-150',
              active ? 'bg-honey text-ink' : 'bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <span className="text-sm font-semibold leading-tight">{STAGES[stage].label}</span>
            <span className="flex w-full items-end justify-between gap-2">
              <span className={cn('font-display text-2xl font-semibold leading-none', !posts.length && !active && 'text-white/60')}>{posts.length}</span>
              <span className="hidden -space-x-2 lg:flex" aria-hidden>
                {posts.filter((post) => post.post_media?.length).slice(0, 3).map((post) => (
                  <PostImage key={post.id} post={post} showCount={false} className={cn('h-8 w-8 rounded-[8px] border-2', active ? 'border-honey' : 'border-[#3a3536]')} />
                ))}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
