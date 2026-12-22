import { useLayoutEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Plus, Settings, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { clearModalLocks } from '@/lib/clearModalLocks';
import { useAuth } from '@/lib/AuthContext';
import { useMembership } from '@/lib/membershipContext';
import { useClient } from '@/lib/clientContext';
import { useWorkspace } from '@/lib/WorkspaceContext';
import { getProfile } from '@/lib/profile';
import { HexMark } from '@/components/brand/HexMark';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { Button } from '@/components/ui/button';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { QuickSearch } from '@/components/shell/QuickSearch';
import { useNavigateOnClientSwitch } from '@/app/useNavigateOnClientSwitch';
import { cn } from '@/lib/utils';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { HeaderClientSwitcher } from '@/components/HeaderClientSwitcher';
import { formatRoleLabel } from '@/lib/clientRoles';
import { NotificationsProvider } from '@/lib/notifications/NotificationsProvider';
import { PendingClientInviteNotifier } from '@/lib/PendingClientInviteNotifier';
import { buildPhoneNav, buildRailNav, canCreatePosts } from '@/app/navConfig';
import { MobileBottomNav } from '@/app/MobileBottomNav';
import { DEVICE_TIERS, useDeviceTier, useStandaloneDisplay } from '@/lib/deviceTier';

function RailLink({ to, label, title, icon: Icon }) {
  return (
    <NavLink
      to={to}
      title={title}
      className={({ isActive }) =>
        cn(
          'flex w-full flex-col items-center gap-1 rounded-[14px] py-2.5 text-xs font-semibold transition-colors',
          isActive ? 'bg-honey text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white',
        )
      }
    >
      <Icon className="h-5 w-5" aria-hidden />
      {label}
    </NavLink>
  );
}

function Rail({ nav, homeTo }) {
  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-3 z-30 my-3 ml-3 flex h-[calc(100dvh-1.5rem)] w-[84px] shrink-0 flex-col items-center rounded-[24px] bg-ink px-2 py-4"
    >
      <Link to={homeTo} aria-label="socialHyve home" className="mb-5 rounded-[12px]">
        <HexMark variant="dark" size={42} />
      </Link>
      <div className="no-scrollbar flex w-full flex-1 flex-col gap-1 overflow-y-auto">
        {nav.main.map((item) => <RailLink key={item.to} {...item} />)}
      </div>
      <div className="flex w-full flex-col gap-1 pt-2">
        {nav.bottom.map((item) => <RailLink key={item.to} {...item} />)}
      </div>
    </nav>
  );
}

function AccountMenu({ name, email, role, workspaceName, isTeam, onSignOut }) {
  return (
    <Menu
      align="right"
      label="Your account"
      trigger={(props) => (
        <button {...props} aria-label="Your account" className="flex h-11 w-11 items-center justify-center rounded-full">
          <HexAvatar name={name || email || '?'} size={36} />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="border-b border-neutral-200 px-3 pb-3 pt-2">
            <p className="truncate text-sm font-semibold">{name || email}</p>
            {name ? <p className="truncate text-xs text-neutral-500">{email}</p> : null}
            <p className="mt-1 text-xs text-neutral-500">
              {[role, workspaceName].filter(Boolean).join(' at ')}
            </p>
          </div>
          <div className="pt-1.5">
            {isTeam ? (
              <Link to="/app/people" onClick={close} className={cn(menuItemClass, 'md:hidden')}>
                <Users className="h-4 w-4" aria-hidden /> People
              </Link>
            ) : null}
            <Link to="/app/settings/account" onClick={close} className={menuItemClass}>
              <Settings className="h-4 w-4" aria-hidden /> Settings
            </Link>
            <button type="button" onClick={onSignOut} className={menuItemClass}>
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </div>
        </>
      )}
    </Menu>
  );
}

export function AppLayout() {
  const { logout, user } = useAuth();
  const membership = useMembership();
  const clientCtx = useClient();
  const { workspace } = useWorkspace();
  const location = useLocation();
  const isPhone = useDeviceTier() === DEVICE_TIERS.MOBILE;
  const standalone = useStandaloneDisplay();
  useNavigateOnClientSwitch();

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: getProfile,
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  useLayoutEffect(() => {
    clearModalLocks();
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const nav = buildRailNav(membership);
  const showSwitcher = !membership.isClientOnly || clientCtx.clients.length > 1;
  const showCreate = canCreatePosts(membership, clientCtx);
  const composing = /^\/app\/posts\/(new|[^/]+\/edit)/.test(location.pathname);

  return (
    <NotificationsProvider>
      <PendingClientInviteNotifier />
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to the page
      </a>
      <div className={cn('flex min-h-[100dvh] items-start bg-paper', standalone && 'standalone-app')}>
        {isPhone ? null : <Rail nav={nav} homeTo={nav.main[0]?.to ?? '/app'} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-2 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] md:px-6 md:pb-4 md:pt-4 xl:px-8">
            {isPhone ? <HexMark size={36} className="mr-1" /> : null}
            {showSwitcher ? <HeaderClientSwitcher className="max-w-[16rem]" /> : null}
            {membership.isOrgTeam ? <QuickSearch /> : null}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {showCreate && !isPhone && !composing ? (
                <Button asChild>
                  <Link to="/app/posts/new">
                    <Plus className="h-4 w-4" aria-hidden /> New post
                  </Link>
                </Button>
              ) : null}
              <NotificationBell variant="icon" />
              <AccountMenu
                name={profile?.full_name}
                email={user?.email}
                role={membership.roleLabel ? formatRoleLabel(membership.roleLabel) : ''}
                workspaceName={workspace?.name}
                isTeam={membership.isOrgTeam}
                onSignOut={logout}
              />
            </div>
          </header>
          <main
            id="main"
            className={cn('w-full min-w-0 px-4 md:px-6 md:pb-10 xl:px-8', isPhone && 'pb-[calc(6rem+env(safe-area-inset-bottom,0px))]')}
          >
            <Outlet />
          </main>
        </div>
        {isPhone ? <MobileBottomNav items={buildPhoneNav(membership)} showCreate={showCreate} /> : null}
      </div>
    </NotificationsProvider>
  );
}
