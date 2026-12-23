import { AppPage, PageBand } from '@/components/shell/AppPage';
import { NavLink, Outlet } from 'react-router-dom';
import { SideScroll } from '@/components/shell/SideScroll';
import { cn } from '@/lib/utils';

const ADMIN_LINKS = [
  { to: '/app/admin', label: 'Overview', end: true },
  { to: '/app/admin/waitlist', label: 'Waitlist' },
  { to: '/app/admin/organizations', label: 'Organizations' },
  { to: '/app/admin/users', label: 'Users' },
];

export function AdminLayout() {
  return (
    <AppPage>
      <PageBand title="Admin" subtitle="People, waitlist, organizations and plans.">
        <SideScroll>
          <nav className="inline-flex gap-1 rounded-full bg-white/10 p-1" aria-label="Admin pages">
            {ADMIN_LINKS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => cn(
                  'inline-flex h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors md:h-9',
                  isActive ? 'bg-honey text-ink' : 'text-white/80 hover:bg-white/10 hover:text-white',
                )}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </SideScroll>
      </PageBand>

      <Outlet />
    </AppPage>
  );
}
