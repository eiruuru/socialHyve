import { addMonths, addWeeks, endOfWeek, format, isValid, parse, startOfWeek } from 'date-fns';
import { ChevronDown, ChevronLeft, ChevronRight, PenLine, Plus, Upload } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, BandTabs, PageBand } from '@/components/shell/AppPage';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { Button } from '@/components/ui/button';
import { ContentCalendar } from '@/features/calendar/ContentCalendar';
import { useClient } from '@/lib/clientContext';
import { canSchedulePosts } from '@/lib/clientRoles';
import { DEVICE_TIERS, useDeviceTier } from '@/lib/deviceTier';
import { useMembership } from '@/lib/membershipContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { listPosts } from '@/lib/posts';
import { useAllPosts } from '@/lib/useAllPosts';
import { useLivePosts } from '@/lib/useLivePosts';

const VIEWS = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'list', label: 'List' },
];

function parseDate(params) {
  const day = params.get('day');
  const month = params.get('month');
  const parsed = day ? parse(day, 'yyyy-MM-dd', new Date()) : month ? parse(`${month}-01`, 'yyyy-MM-dd', new Date()) : null;
  if (!parsed || !isValid(parsed)) return new Date();
  // Landing on the current month should show the current week, not the first one.
  const now = new Date();
  return !day && format(parsed, 'yyyy-MM') === format(now, 'yyyy-MM') ? now : parsed;
}

function periodTitle(view, date) {
  if (view !== 'week') return format(date, 'MMMM yyyy');
  const start = startOfWeek(date, { weekStartsOn: 1 });
  const end = endOfWeek(date, { weekStartsOn: 1 });
  return `${format(start, 'd MMM')} to ${format(end, 'd MMM')}`;
}

function AddMenu() {
  return (
    <Menu
      align="right"
      label="Add posts"
      trigger={(props) => (
        <Button {...props}><Plus className="h-4 w-4" aria-hidden /> Add <ChevronDown className="h-4 w-4" aria-hidden /></Button>
      )}
    >
      {() => (
        <>
          <Link to="/app/posts/new" className={menuItemClass}><PenLine className="h-4 w-4" aria-hidden /> Write a post</Link>
          <Link to="/app/posts/import" className={menuItemClass}><Upload className="h-4 w-4" aria-hidden /> Import a spreadsheet</Link>
        </>
      )}
    </Menu>
  );
}

export default function CalendarPage() {
  useDocumentMeta({ title: 'Content calendar', description: PAGE_DESCRIPTIONS.calendar });
  const isPhone = useDeviceTier() === DEVICE_TIERS.MOBILE;
  const { activeClient, clients, loading: clientsLoading } = useClient();
  const membership = useMembership();
  const [params, setParams] = useSearchParams();

  const readOnly = !canSchedulePosts(membership);
  const canCreate = membership.isOrgTeam && !membership.isClientOnly;
  const clientId = activeClient?.id ?? membership.clientMemberships?.[0]?.clientId;
  const canSeeAll = clients.length > 1;
  const showAll = canSeeAll && params.get('scope') === 'all';
  const view = VIEWS.some((item) => item.id === params.get('view')) ? params.get('view') : isPhone ? 'list' : 'month';
  const date = parseDate(params);

  const clientPosts = useQuery({
    queryKey: ['posts', clientId],
    queryFn: () => listPosts({ clientId }),
    enabled: !!clientId && !showAll,
    refetchInterval: 30000,
  });
  const allPosts = useAllPosts({ enabled: showAll });
  const { data: posts = [], isLoading } = showAll ? allPosts : clientPosts;
  useLivePosts(clientId, { enabled: !!clientId, showStatusToasts: true });

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
  };
  const goTo = (next) => update({ day: view === 'week' ? format(next, 'yyyy-MM-dd') : null, month: view === 'week' ? null : format(next, 'yyyy-MM') });
  const step = (amount) => goTo(view === 'week' ? addWeeks(date, amount) : addMonths(date, amount));

  if (!clientsLoading && !clients.length && !clientId) {
    return (
      <EmptyHiveState
        title="No clients yet"
        description={readOnly || membership.isManager ? 'Ask your agency to add you to a client.' : 'Add a client to start planning posts.'}
        action={readOnly || membership.isManager ? null : <Button asChild><Link to="/app/settings/account?tab=clients">Add a client</Link></Button>}
      />
    );
  }

  const unit = view === 'week' ? 'week' : 'month';

  return (
    <AppPage>
      <PageBand
        title={periodTitle(view, date)}
        subtitle={showAll ? 'All clients' : activeClient?.name}
        actions={(
          <>
            <div className="flex items-center gap-1">
              <Button variant="outline-light" size="icon" onClick={() => step(-1)} aria-label={`Previous ${unit}`}><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
              <Button variant="outline-light" onClick={() => update({ day: null, month: null })}>Today</Button>
              <Button variant="outline-light" size="icon" onClick={() => step(1)} aria-label={`Next ${unit}`}><ChevronRight className="h-5 w-5" aria-hidden /></Button>
            </div>
            {canCreate ? <AddMenu /> : null}
          </>
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BandTabs label="Calendar view" tabs={VIEWS} value={view} onChange={(id) => update({ view: id })} />
          {canSeeAll ? (
            <BandTabs
              label="Which clients"
              tabs={[{ id: 'one', label: activeClient?.name || 'This client' }, { id: 'all', label: 'All clients' }]}
              value={showAll ? 'all' : 'one'}
              onChange={(id) => update({ scope: id === 'all' ? 'all' : null })}
            />
          ) : null}
        </div>
      </PageBand>
      {isLoading ? <div className="h-[480px] rounded-[20px] bg-neutral-100" aria-label="Loading the calendar" /> : (
        <ContentCalendar
          posts={posts}
          readOnly={readOnly}
          view={view}
          date={date}
          clientNames={showAll ? new Map(clients.map((client) => [client.id, client.name])) : null}
          onShowDay={(day) => update({ view: 'week', day: format(day, 'yyyy-MM-dd'), month: null })}
        />
      )}
    </AppPage>
  );
}
