import { addDays, format, isSameDay, isToday, startOfDay } from 'date-fns';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SideScroll } from '@/components/shell/SideScroll';
import { PostImage } from '@/features/posts/PostImage';
import { StageDot } from '@/features/posts/StageChip';
import { STAGES, getPostStage, postTime, postTitle } from '@/features/posts/postStage';
import { cn } from '@/lib/utils';

const SHOWN_PER_DAY = 2;

function StripPost({ post, clientName }) {
  const stage = getPostStage(post);
  const time = format(new Date(postTime(post)), 'h:mm a');
  return (
    <Link
      to={`/app/posts/${post.id}`}
      aria-label={`${postTitle(post)}, ${clientName}, ${time}, ${STAGES[stage].label}`}
      className="group block overflow-hidden rounded-[14px] bg-ink-soft"
    >
      <PostImage post={post} className="aspect-square w-full transition-opacity duration-150 group-hover:opacity-90" />
      <span className="block px-2.5 py-2">
        <span className="flex items-center gap-1.5 font-mono text-xs text-white">
          <StageDot stage={stage} className={stage === 'scheduled' ? 'bg-white' : ''} />
          {time}
        </span>
        <span className="mt-0.5 block truncate text-xs text-white/70">{clientName}</span>
      </span>
    </Link>
  );
}

/** The next seven days as a strip of the actual posts. */
export function WeekStrip({ posts, clientNames, canCreate }) {
  const today = startOfDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  return (
    <SideScroll hint="More days this way" wrapperClassName="-mx-5 max-w-none md:-mx-8" className="snap-x snap-mandatory scroll-px-5 px-5 md:scroll-px-8 md:px-8">
      <ol className="grid min-w-[920px] grid-cols-7 gap-3">
        {days.map((day) => {
          const dayPosts = posts.filter((post) => postTime(post) && isSameDay(new Date(postTime(post)), day));
          const more = dayPosts.length - SHOWN_PER_DAY;
          return (
            <li key={day.toISOString()} className="flex min-w-0 snap-start flex-col gap-2">
              <p className={cn('flex items-baseline gap-1.5 border-t-2 pt-2 text-sm font-semibold', isToday(day) ? 'border-honey text-honey' : 'border-white/15 text-white/75')}>
                {isToday(day) ? 'Today' : format(day, 'EEE')}
                <span className="font-mono text-xs font-medium">{format(day, 'd')}</span>
              </p>
              {dayPosts.slice(0, SHOWN_PER_DAY).map((post) => (
                <StripPost key={post.id} post={post} clientName={clientNames.get(post.client_id) || 'Client'} />
              ))}
              {more > 0 ? (
                <Link to={`/app/calendar?scope=all&month=${format(day, 'yyyy-MM')}`} className="rounded-full py-1.5 text-center text-xs font-semibold text-white/75 hover:text-white">
                  {more} more
                </Link>
              ) : null}
              {dayPosts.length === 0 && canCreate ? (
                <Link
                  to={`/app/posts/new?date=${day.toISOString()}`}
                  aria-label={`Add a post on ${format(day, 'EEEE, MMMM d')}`}
                  className="flex aspect-square items-center justify-center rounded-[14px] border border-dashed border-white/25 text-white/60 transition-colors hover:border-honey hover:text-honey"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ol>
    </SideScroll>
  );
}
