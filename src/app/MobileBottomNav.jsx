import { Link, NavLink } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

function Tab({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(
          'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors',
          isActive ? 'text-honey-dark' : 'text-neutral-500',
        )
      }
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span className="max-w-full truncate">{item.label}</span>
    </NavLink>
  );
}

export function MobileBottomNav({ items, showCreate }) {
  if (!items.length) return null;
  const middle = Math.ceil(items.length / 2);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white pb-safe md:hidden"
      aria-label="Main navigation"
    >
      <div className="flex h-16 items-stretch justify-around px-1">
        {items.slice(0, showCreate ? middle : undefined).map((item) => <Tab key={item.to} item={item} />)}
        {showCreate ? (
          <>
            <div className="flex flex-1 items-center justify-center">
              <Link
                to="/app/posts/new"
                aria-label="New post"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-honey text-ink"
              >
                <Plus className="h-6 w-6" aria-hidden />
              </Link>
            </div>
            {items.slice(middle).map((item) => <Tab key={item.to} item={item} />)}
          </>
        ) : null}
      </div>
    </nav>
  );
}
