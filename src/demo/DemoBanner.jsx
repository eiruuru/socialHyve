import { useState } from 'react';
import { ChevronDown, FlaskConical, LogOut, RotateCcw } from 'lucide-react';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { DEMO_USERS } from './demoUsers';
import { demoUser, enterDemo, exitDemo, isDemoMode, resetDemoData } from './demoMode';

/** Strip across the top in demo mode: who you are, switch person, reset, leave. */
export function DemoBanner() {
  const [on] = useState(isDemoMode);
  if (!on) return null;
  const current = demoUser();
  return (
    <div className="relative z-40 flex min-h-11 items-center gap-2 bg-honey px-4 py-1 text-sm text-ink md:px-6">
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 truncate"><span className="font-semibold">Demo.</span> <span className="hidden sm:inline">Sample data in this browser. Nothing is posted anywhere.</span></p>
      <Menu
        align="right"
        className="ml-auto"
        panelClassName="w-80"
        label="Demo options"
        trigger={(props) => (
          <button {...props} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 font-semibold text-white">
            View as {current.label} <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      >
        {() => (
          <>
            {Object.entries(DEMO_USERS).map(([key, person]) => (
              <button key={key} type="button" onClick={() => enterDemo(key)} className={menuItemClass}>
                <span>
                  <span className="block font-semibold">{person.label}, {person.name}</span>
                  <span className="block text-xs text-neutral-500">{person.blurb}</span>
                </span>
              </button>
            ))}
            <div className="mt-1.5 border-t border-neutral-200 pt-1.5">
              <button type="button" onClick={resetDemoData} className={menuItemClass}><RotateCcw className="h-4 w-4" aria-hidden /> Reset sample data</button>
              <button type="button" onClick={exitDemo} className={menuItemClass}><LogOut className="h-4 w-4" aria-hidden /> Leave the demo</button>
            </div>
          </>
        )}
      </Menu>
    </div>
  );
}
