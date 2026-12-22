import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Small popover used for switchers and menus. `trigger` gets the button props;
 * `children` gets a close function.
 */
export function Menu({ trigger, children, align = 'left', side = 'bottom', className, panelClassName, label }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {trigger({
        ref: buttonRef,
        type: 'button',
        onClick: () => setOpen((value) => !value),
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
      })}
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className={cn(
            'absolute z-50 max-h-[70dvh] w-64 overflow-y-auto rounded-[16px] border border-neutral-200 bg-white p-1.5 text-ink shadow-hyve-lg',
            side === 'top' ? 'bottom-[calc(100%+0.5rem)]' : 'top-[calc(100%+0.5rem)]',
            align === 'right' ? 'right-0' : 'left-0',
            panelClassName,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

export const menuItemClass = 'flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-neutral-100 md:min-h-10';
