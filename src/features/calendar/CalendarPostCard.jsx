import { useRef } from 'react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { PostImage } from '@/features/posts/PostImage';
import { StageDot } from '@/features/posts/StageChip';
import { getPostCalendarDate } from '@/features/posts/postNavUtils';
import { STAGES, getPostStage, postTitle } from '@/features/posts/postStage';
import { cn } from '@/lib/utils';

const NON_DRAGGABLE_STATUSES = new Set(['published', 'publishing']);

export function isPostDraggable(post) {
  return !!post && !NON_DRAGGABLE_STATUSES.has(post.status);
}

/** A post on the calendar. `large` shows the picture, otherwise a compact row. */
export function CalendarPostCard({
  post,
  large = false,
  clientName,
  draggable = false,
  onDragStart,
  onDragEnd,
  isDragging = false,
  navSearch = '',
}) {
  const navigate = useNavigate();
  const justDraggedRef = useRef(false);
  const stage = getPostStage(post);
  const date = getPostCalendarDate(post);
  const time = date ? format(new Date(date), 'h:mm a') : 'No time';
  const title = postTitle(post, 60);

  const handleClick = () => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    navigate(`/app/posts/${post.id}${navSearch}`);
  };

  return (
    <button
      type="button"
      draggable={draggable}
      onClick={handleClick}
      onDragStart={draggable ? (event) => {
        justDraggedRef.current = false;
        event.dataTransfer.setData('text/plain', post.id);
        event.dataTransfer.effectAllowed = 'move';
        onDragStart?.(post);
      } : undefined}
      onDragEnd={draggable ? () => {
        justDraggedRef.current = true;
        setTimeout(() => { justDraggedRef.current = false; }, 0);
        onDragEnd?.();
      } : undefined}
      aria-label={`${title}${clientName ? `, ${clientName}` : ''}, ${time}, ${STAGES[stage].label}`}
      className={cn(
        'w-full min-w-0 overflow-hidden rounded-[12px] border border-neutral-200 bg-white text-left transition-colors hover:border-ink',
        !large && 'flex items-center gap-2 p-1',
        draggable && 'cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-40',
      )}
    >
      <PostImage post={post} showCount={large} className={large ? 'aspect-[4/3] w-full' : 'h-9 w-9 shrink-0 rounded-[8px]'} />
      <span className={cn('block min-w-0', large ? 'px-2 py-1.5' : 'flex-1')}>
        <span className="flex items-center gap-1.5 font-mono text-xs text-neutral-600">
          <StageDot stage={stage} className="h-2 w-2" />
          <span className="truncate">{time}</span>
        </span>
        <span className="block truncate text-xs font-semibold">{clientName || title}</span>
      </span>
    </button>
  );
}
