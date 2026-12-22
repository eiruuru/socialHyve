import { format, isSameMonth, isToday } from 'date-fns';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalendarPostCard, isPostDraggable } from './CalendarPostCard';
import { isPastCalendarDay } from '@/lib/scheduleTime';
import { cn } from '@/lib/utils';

const MONTH_LIMIT = 3;

export function CalendarDayCell({
  day,
  posts,
  week = false,
  currentDate,
  readOnly,
  clientNames,
  navSearch,
  drag,
  onShowDay,
}) {
  const past = isPastCalendarDay(day);
  const today = isToday(day);
  const outside = !week && !isSameMonth(day, currentDate);
  const shown = week || posts.length <= MONTH_LIMIT ? posts : posts.slice(0, MONTH_LIMIT - 1);
  const hidden = posts.length - shown.length;
  const isTarget = drag.target === day.toDateString();

  return (
    <div
      onDragOver={(event) => drag.over(event, day)}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) drag.leave(day); }}
      onDrop={(event) => drag.drop(event, day)}
      className={cn(
        'group/day flex min-w-0 flex-col gap-1.5 border-b border-r border-neutral-200 p-1.5 transition-colors xl:p-2',
        week ? 'min-h-[440px]' : 'min-h-[148px]',
        outside ? 'bg-neutral-50' : 'bg-white',
        past && !outside && 'bg-neutral-50',
        isTarget && 'bg-honey-light',
      )}
    >
      <div className="flex h-7 items-center justify-between">
        <span
          className={cn(
            'flex h-7 min-w-7 items-center justify-center rounded-full px-1 font-mono text-sm',
            today ? 'bg-coral font-semibold text-white' : outside || past ? 'text-neutral-500' : 'font-medium text-ink',
          )}
        >
          {format(day, 'd')}
          {today ? <span className="sr-only"> (today)</span> : null}
        </span>
        {!readOnly && !past ? (
          <Link
            to={`/app/posts/new?date=${day.toISOString()}`}
            aria-label={`New post on ${format(day, 'MMMM d')}`}
            className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-500 opacity-100 transition-opacity hover:bg-honey hover:text-ink focus-visible:opacity-100 xl:opacity-0 xl:group-hover/day:opacity-100"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {shown.map((post) => (
        <CalendarPostCard
          key={post.id}
          post={post}
          large={week || posts.length === 1}
          clientName={clientNames?.get(post.client_id)}
          navSearch={navSearch}
          draggable={!readOnly && isPostDraggable(post)}
          isDragging={drag.postId === post.id}
          onDragStart={drag.start}
          onDragEnd={drag.end}
        />
      ))}
      {hidden > 0 ? (
        <button type="button" onClick={() => onShowDay(day)} className="rounded-full py-1 text-xs font-semibold text-honey-dark hover:underline">
          {hidden} more
        </button>
      ) : null}
    </div>
  );
}
