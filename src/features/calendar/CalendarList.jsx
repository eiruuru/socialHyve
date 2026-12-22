import { format, isToday, isTomorrow, startOfDay } from 'date-fns';
import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Disclosure } from '@/components/ui/Disclosure';
import { Button } from '@/components/ui/button';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { PostImage } from '@/features/posts/PostImage';
import { StageChip } from '@/features/posts/StageChip';
import { getPostCalendarDate } from '@/features/posts/postNavUtils';
import { getPostStage, postTitle } from '@/features/posts/postStage';
import { isPostDraggable } from './CalendarPostCard';

function dayLabel(day) {
  if (isToday(day)) return 'Today';
  if (isTomorrow(day)) return 'Tomorrow';
  return format(day, 'EEEE');
}

/** The month as a list, day by day. The default on phones. */
export function CalendarList({ posts, clientNames, navSearch, readOnly, onReschedule }) {
  const days = new Map();
  posts.forEach((post) => {
    const key = startOfDay(new Date(getPostCalendarDate(post))).getTime();
    days.set(key, [...(days.get(key) || []), post]);
  });

  if (!days.size) {
    return (
      <p className="rounded-[20px] border border-dashed border-neutral-300 px-6 py-12 text-center text-neutral-500">
        No posts in this month yet.
      </p>
    );
  }

  const today = startOfDay(new Date()).getTime();
  const sorted = [...days.entries()].sort(([a], [b]) => a - b);
  const earlier = sorted.filter(([key]) => key < today);
  const ahead = sorted.filter(([key]) => key >= today);

  const renderDay = ([key, dayPosts]) => {
    const day = new Date(key);
    return (
      <li key={key} id={`day-${format(day, 'yyyy-MM-dd')}`} className="scroll-mt-6 md:grid md:grid-cols-[140px_minmax(0,1fr)] md:gap-6">
        <h3 className="mb-2 flex items-baseline gap-2 md:mb-0 md:block md:pt-3">
          <span className="font-display text-lg font-semibold">{dayLabel(day)}</span>
          <span className="font-mono text-sm text-neutral-500 md:block">{format(day, 'd MMM')}</span>
        </h3>
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-[20px] border border-neutral-200 bg-white">
          {dayPosts.map((post) => (
            <li key={post.id} className="flex items-center gap-2 pr-2 md:pr-3">
              <Link to={`/app/posts/${post.id}${navSearch}`} className="flex min-w-0 flex-1 items-center gap-3 p-3 hover:bg-neutral-50">
                <PostImage post={post} className="h-20 w-20 shrink-0 rounded-[12px]" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-sm">{format(new Date(getPostCalendarDate(post)), 'h:mm a')}</span>
                    <StageChip stage={getPostStage(post)} />
                  </span>
                  <span className="mt-1 block truncate font-semibold">{postTitle(post, 70)}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-sm text-neutral-500">
                    {post.publish_facebook ? <PlatformChip platform="facebook" iconOnly /> : null}
                    {post.publish_instagram ? <PlatformChip platform="instagram" iconOnly /> : null}
                    <span className="truncate">{clientNames?.get(post.client_id)}</span>
                  </span>
                </span>
              </Link>
              {!readOnly && isPostDraggable(post) ? (
                <Button variant="ghost" size="icon" aria-label={`Change the time of ${postTitle(post, 40)}`} onClick={() => onReschedule(post)}>
                  <CalendarClock className="h-5 w-5" aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </li>
    );
  };

  if (!ahead.length) return <ol className="space-y-6">{earlier.map(renderDay)}</ol>;
  return (
    <div className="space-y-6">
      {earlier.length ? (
        <Disclosure summaryClassName="justify-start text-[15px] font-semibold text-neutral-600 hover:text-ink" label={`Earlier this month (${earlier.reduce((sum, [, list]) => sum + list.length, 0)})`}>
          <ol className="mt-3 space-y-6">{earlier.map(renderDay)}</ol>
        </Disclosure>
      ) : null}
      <ol className="space-y-6">{ahead.map(renderDay)}</ol>
    </div>
  );
}
