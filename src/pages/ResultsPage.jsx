import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { SideScroll } from '@/components/shell/SideScroll';
import { Button } from '@/components/ui/button';
import { BestPost } from '@/features/results/BestPost';
import { MonthInWords } from '@/features/results/MonthInWords';
import { PostNumbers, ReachNote } from '@/features/results/PostNumbers';
import { ShareReport } from '@/features/results/ShareReport';
import { useClient } from '@/lib/clientContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { monthName, monthOf, shiftMonth, summarizeMonth } from '@/lib/resultNumbers';
import { fetchLatestNumbers, listMonthResults } from '@/lib/results';
import { getBrowserTimezone } from '@/lib/scheduleTime';
import { cn } from '@/lib/utils';

const SORTS = [['best', 'Best first'], ['likes', 'Likes'], ['comments', 'Comments'], ['newest', 'Newest']];

/** How a client's posts did, month by month. */
export default function ResultsPage() {
  const { activeClient: client, clients, loading } = useClient();
  if (loading) return <div className="h-56 rounded-[24px] bg-neutral-200" aria-label="Loading results" />;
  if (!client || !clients.length) {
    return <EmptyHiveState title="Add a client first" description="Results show up here once their posts are out." action={<Button asChild><Link to="/app/clients">Clients</Link></Button>} />;
  }
  return <ClientResults key={client.id} client={client} />;
}

function ClientResults({ client }) {
  useDocumentMeta({ title: `Results for ${client.name}`, description: PAGE_DESCRIPTIONS.results });
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const timeZone = client.default_timezone || getBrowserTimezone();
  const thisMonth = monthOf(new Date().toISOString(), timeZone);
  const wanted = searchParams.get('month');
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(wanted || '') && wanted <= thisMonth ? wanted : thisMonth;
  const [sort, setSort] = useState('best');
  const [sharing, setSharing] = useState(false);
  const queryKey = ['results', client.id, month];

  const { data: allPosts = [], isLoading, error } = useQuery({ queryKey, queryFn: () => listMonthResults(client.id, month) });
  // Opening a month asks Facebook and Instagram for new numbers; what we have shows meanwhile.
  const latest = useQuery({
    queryKey: ['results-latest', client.id, month],
    queryFn: () => fetchLatestNumbers(client.id, month),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  useEffect(() => {
    if (latest.data?.updated) queryClient.invalidateQueries({ queryKey: ['results', client.id, month] });
  }, [latest.data, latest.dataUpdatedAt, queryClient, client.id, month]);

  const summary = summarizeMonth(allPosts, month, timeZone);
  const { posts, best } = summary;
  const goTo = (steps) => setSearchParams({ month: shiftMonth(month, steps) }, { replace: true });
  const noReach = posts.some((post) => post.post_results?.some((row) => row.problem === 'permission')) && summary.totals.reach == null;
  const trouble = latest.error?.message || latest.data?.problem;

  return (
    <AppPage>
      <PageBand
        title={`${client.name} in ${monthName(month, { year: month.slice(0, 4) !== thisMonth.slice(0, 4) })}`}
        actions={(
          <>
            <div className="flex">
              <Button variant="outline-light" size="icon" onClick={() => goTo(-1)} aria-label="Month before"><ChevronLeft className="h-5 w-5" /></Button>
              <Button variant="outline-light" size="icon" className="ml-1.5" onClick={() => goTo(1)} disabled={month === thisMonth} aria-label="Month after"><ChevronRight className="h-5 w-5" /></Button>
            </div>
            <Button onClick={() => setSharing(true)} disabled={!posts.length}>Share the report</Button>
          </>
        )}
      >
        {isLoading ? <div className="h-20 rounded-[16px] bg-white/10" aria-label="Loading the numbers" /> : posts.length ? <MonthInWords summary={summary} month={month} timeZone={timeZone} /> : <p className="text-lg text-white/75">Nothing went out {month === thisMonth ? 'yet this month' : 'that month'}.</p>}
      </PageBand>

      {error ? <p role="alert" className="rounded-[20px] bg-rust-pale p-5 text-rust">The results did not load: {error.message}</p> : null}

      {posts.length ? (
        <>
          {trouble ? <p role="status" className="rounded-[20px] bg-honey-light p-5">Some numbers could not be updated: {trouble}</p> : null}
          {noReach ? (
            <p className="rounded-[20px] bg-honey-light p-5">
              This Facebook connection does not share reach. Make a new token with read_insights and instagram_manage_insights ticked, then paste it in <Link to="/app/settings/account?tab=meta" className="font-semibold text-honey-dark underline underline-offset-4">Settings, Facebook login</Link>.
            </p>
          ) : null}
          {best && posts.length > 1 ? <BestPost post={best} timeZone={timeZone} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SideScroll role="group" aria-label="Sort by" className="flex gap-1 rounded-full bg-neutral-100 p-1">
              {SORTS.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={sort === id} onClick={() => setSort(id)} className={cn('h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors duration-150 md:h-9', sort === id ? 'bg-ink text-white' : 'hover:bg-neutral-200')}>{label}</button>
              ))}
            </SideScroll>
            <Button variant="ghost" onClick={() => latest.refetch()} disabled={latest.isFetching}>
              <RefreshCw className="h-4 w-4" aria-hidden /> {latest.isFetching ? 'Getting the latest numbers…' : 'Get the latest numbers'}
            </Button>
          </div>
          <PostNumbers posts={posts} by={sort} timeZone={timeZone} linkToApp />
          <ReachNote posts={posts} />
        </>
      ) : null}
      {sharing ? <ShareReport client={client} month={month} onClose={() => setSharing(false)} /> : null}
    </AppPage>
  );
}
