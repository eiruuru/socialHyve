import { useEffect, useRef } from 'react';
import { SideScroll } from '@/components/shell/SideScroll';
import { cn } from '@/lib/utils';

/** Page wrapper: same rhythm and entrance on every app screen. */
export function AppPage({ className, children }) {
  return <div className={cn('min-w-0 animate-page-in space-y-5 md:space-y-6', className)}>{children}</div>;
}

/** Dark band at the top of a page: title, one line of context, actions, then filters or tabs. */
export function PageBand({ title, subtitle, back, actions, children, className, bodyClassName }) {
  return (
    <header className={cn('rounded-[24px] bg-ink p-5 text-white md:px-8 md:py-7', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-64">
          {back}
          <h1 className="text-balance font-display text-[1.75rem] font-semibold leading-tight md:text-4xl">{title}</h1>
          {subtitle ? <p className="mt-1.5 max-w-2xl text-[15px] text-white/75">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children ? <div className={cn('mt-5', bodyClassName)}>{children}</div> : null}
    </header>
  );
}

/** Pill tabs for use on the ink band. tabs: [{ id, label, count? }] */
export function BandTabs({ tabs, value, onChange, label, className }) {
  const scrollRef = useRef(null);
  // On phones the row scrolls; keep the chosen tab in sight.
  useEffect(() => {
    const row = scrollRef.current;
    const chosen = row?.querySelector('[aria-pressed="true"]');
    if (chosen) row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
  }, [value]);

  return (
    <SideScroll scrollRef={scrollRef} wrapperClassName={className}>
      <div role="group" aria-label={label} className="inline-flex gap-1 rounded-full bg-white/10 p-1">
        {tabs.map((tab) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors md:h-9',
                active ? 'bg-honey text-ink' : 'text-white/80 hover:bg-white/10 hover:text-white',
              )}
            >
              {tab.label}
              {tab.count > 0 ? (
                <span className={cn('font-mono text-xs font-medium', active ? 'text-ink/80' : 'text-white/65')}>{tab.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </SideScroll>
  );
}
