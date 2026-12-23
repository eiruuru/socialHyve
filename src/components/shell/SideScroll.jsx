import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const SEEN_KEY = 'socialhyve:side-scroll-seen';
const FADE = 48;

function hintSeen() {
  try {
    return !!localStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

function rememberHint() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Private windows can refuse storage. The hint then shows again next time.
  }
}

function fadeFor(left, right) {
  if (!left && !right) return undefined;
  return `linear-gradient(to right, ${left ? 'transparent' : '#000'}, #000 ${FADE}px, #000 calc(100% - ${FADE}px), ${right ? 'transparent' : '#000'})`;
}

/**
 * A row or table that can be wider than the screen. It has no scrollbar: the
 * edge fades and an arrow appears on the side where there is more. With `hint`
 * it also says so in words, until the person has scrolled one of these once.
 */
export function SideScroll({ children, className, wrapperClassName, hint, scrollRef, ...props }) {
  const ownRef = useRef(null);
  const ref = scrollRef || ownRef;
  const [more, setMore] = useState({ left: false, right: false });
  const [showHint, setShowHint] = useState(() => !!hint && !hintSeen());

  const measure = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const left = row.scrollLeft > 4;
    const right = row.scrollLeft < row.scrollWidth - row.clientWidth - 4;
    setMore((now) => (now.left === left && now.right === right ? now : { left, right }));
  }, [ref]);

  useEffect(() => {
    const row = ref.current;
    const observer = new window.ResizeObserver(measure);
    observer.observe(row);
    [...row.children].forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [ref, measure, children]);

  const onScroll = () => {
    measure();
    if (showHint && ref.current.scrollLeft > 24) {
      setShowHint(false);
      rememberHint();
    }
  };

  const go = (direction) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current.scrollBy({ left: direction * ref.current.clientWidth * 0.75, behavior: calm ? 'auto' : 'smooth' });
  };

  const arrow = (side) => {
    const Icon = side === 'left' ? ChevronLeft : ChevronRight;
    const label = side === 'left' ? 'More to the left' : 'More to the right';
    return (
      <div className={cn('pointer-events-none absolute inset-y-0 z-10 flex items-center', side === 'left' ? 'left-0' : 'right-0')}>
        <div className="pointer-events-auto sticky bottom-28 top-28 flex items-center gap-2">
          {side === 'right' && showHint ? (
            <span role="status" className="pointer-events-none whitespace-nowrap rounded-full bg-ink px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-white/25">{hint}</span>
          ) : null}
          <button type="button" aria-label={label} title={label} onClick={() => go(side === 'left' ? -1 : 1)} className="flex h-11 w-11 items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 bg-white text-ink transition-colors duration-150 hover:bg-honey">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
          </button>
        </div>
      </div>
    );
  };

  const fade = fadeFor(more.left, more.right);
  return (
    <div className={cn('relative min-w-0 max-w-full', wrapperClassName)}>
      <div ref={ref} onScroll={onScroll} className={cn('no-scrollbar relative overflow-x-auto', className)} style={{ maskImage: fade, WebkitMaskImage: fade }} {...props}>
        {children}
      </div>
      {more.left ? arrow('left') : null}
      {more.right ? arrow('right') : null}
    </div>
  );
}
