import { useMemo } from 'react';
import { differenceInCalendarDays, format } from 'date-fns';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CircleAlert, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { Button } from '@/components/ui/button';
import { NeedsYou } from '@/features/home/NeedsYou';
import { WeekStrip } from '@/features/home/WeekStrip';
import { PostImage } from '@/features/posts/PostImage';
import { postsNeedingAction, postTime, postTitle, upcomingPosts } from '@/features/posts/postStage';
import { usePostActions } from '@/features/posts/usePostActions';
import { useAuth } from '@/lib/AuthContext';
import { useClient } from '@/lib/clientContext';
import { canApprovePosts, hasCreativesQaAccess } from '@/lib/clientRoles';
import { useMembership } from '@/lib/membershipContext';
import { listMetaSessionsInUse, listWorkspaceMetaPages } from '@/lib/metaAccounts';
import { getProfile } from '@/lib/profile';
import { useAllPosts } from '@/lib/useAllPosts';

const RENEW_SOON_DAYS = 14;

function greeting(name) {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name.split(' ')[0]}` : part;
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function summary({ failed, review, thisWeek }) {
  const parts = [];
  if (failed) parts.push(`${count(failed, 'post')} did not go out`);
  if (review) parts.push(`${count(review, 'post')} ${review === 1 ? 'waits' : 'wait'} for approval`);
  parts.push(thisWeek ? `${count(thisWeek, 'post')} ${thisWeek === 1 ? 'is' : 'are'} planned for the next seven days` : 'nothing is planned for the next seven days');
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** Facebook logins that need attention, in words. */
function connectionProblem(sessions) {
  for (const session of sessions) {
    if (session.connection_status === 'needs_reconnect') {
      return session.kind === 'business' ? 'Meta Business needs a new token before posts can go out.' : 'Facebook needs a new login before posts can go out.';
    }
    if (session.token_expires_at && session.kind !== 'business') {
      const days = differenceInCalendarDays(new Date(session.token_expires_at), new Date());
      if (days <= RENEW_SOON_DAYS) {
        return days < 0 ? 'The Facebook login has run out.' : `The Facebook login runs out in ${count(days, 'day')}.`;
      }
    }
  }
  return null;
}

function ClientRow({ client, pages, next, onOpen }) {
  const platforms = ['facebook', 'instagram'].filter((platform) => pages.some((page) => page.platform === platform));
  return (
    <li>
      <button type="button" onClick={onOpen} className="group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-neutral-50">
        <HexAvatar name={client.name} size={38} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{client.name}</span>
          <span className="block truncate text-sm text-neutral-500">
            {next ? `Next post ${format(new Date(next.scheduled_at), 'EEE d MMM, h:mm a')}` : 'Nothing planned'}
          </span>
        </span>
        {platforms.length ? (
          <span className="flex gap-1">{platforms.map((platform) => <PlatformChip key={platform} platform={platform} iconOnly iconSize="md" />)}</span>
        ) : (
          <span className="rounded-full bg-rust-pale px-2.5 py-1 text-xs font-semibold text-rust">No pages linked</span>
        )}
      </button>
    </li>
  );
}

/** What went out lately, for clients. */
function RecentPosts({ posts }) {
  const recent = posts
    .filter((post) => post.status === 'published')
    .sort((a, b) => Date.parse(postTime(b)) - Date.parse(postTime(a)))
    .slice(0, 6);
  if (!recent.length) return null;
  return (
    <section>
      <h2 className="mb-3 font-display text-xl font-semibold">Just went out</h2>
      <ul className="grid grid-cols-3 gap-2">
        {recent.map((post) => (
          <li key={post.id}>
            <Link to={`/app/posts/${post.id}`} aria-label={postTitle(post)} className="block overflow-hidden rounded-[14px] transition-opacity duration-150 hover:opacity-90">
              <PostImage post={post} className="aspect-square w-full" />
            </Link>
            <p className="mt-1 text-sm text-neutral-500">{format(new Date(postTime(post)), 'd MMM')}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  useDocumentMeta({ title: 'Home', description: 'What needs you, what goes out this week, and how every client is doing.' });
  const navigate = useNavigate();
  const { user } = useAuth();
  const membership = useMembership();
  const { clients, activeClient, showAll, setActiveClient, loading: clientsLoading } = useClient();
  const actions = usePostActions();
  const { data: allPosts = [], isLoading } = useAllPosts();
  // The header decides: everything, or one client. The list of clients always shows all of them.
  const only = clients.length > 1 && !showAll ? activeClient : null;
  const posts = useMemo(() => (only ? allPosts.filter((post) => post.client_id === only.id) : allPosts), [allPosts, only]);
  const { data: profile } = useQuery({ queryKey: ['profile', user?.id], queryFn: getProfile, enabled: !!user?.id, staleTime: 60_000 });

  const isClient = membership.isClientOnly;
  const { data: sessions = [] } = useQuery({ queryKey: ['meta-sessions'], queryFn: listMetaSessionsInUse, enabled: !isClient });
  const { data: pages = [], isSuccess: pagesLoaded } = useQuery({ queryKey: ['meta-pages', 'home'], queryFn: () => listWorkspaceMetaPages(), enabled: !isClient });

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const waiting = useMemo(() => {
    const items = postsNeedingAction(posts);
    if (!isClient) return items;
    // Clients answer posts; the rest is the team's work.
    return hasCreativesQaAccess(membership) ? items.filter((item) => item.stage === 'review') : [];
  }, [posts, isClient, membership]);
  const upcoming = useMemo(() => upcomingPosts(posts), [posts]);
  const nextPosts = useMemo(() => upcomingPosts(allPosts), [allPosts]);
  const weekEnd = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const problem = connectionProblem(sessions);

  if (!clientsLoading && !clients.length && !isClient) {
    return (
      <AppPage>
        <PageBand
          title="Start with your first client"
          subtitle={membership.isManager ? 'Ask your admin to add you to a client, then their posts show up here.' : 'Add a client, link their Facebook and Instagram, then plan the first post.'}
          actions={membership.isManager ? null : (
            <Button asChild><Link to="/app/clients"><Plus className="h-4 w-4" aria-hidden /> Add a client</Link></Button>
          )}
        />
      </AppPage>
    );
  }

  const openClient = (client) => {
    setActiveClient(client);
    navigate('/app/calendar');
  };

  return (
    <AppPage>
      <PageBand
        title={greeting(profile?.full_name || user?.user_metadata?.full_name)}
        subtitle={isLoading ? 'Getting your posts…' : summary({
          failed: waiting.filter((item) => item.stage === 'failed').length,
          review: waiting.filter((item) => item.stage === 'review').length,
          thisWeek: upcoming.filter((post) => Date.parse(post.scheduled_at) < weekEnd).length,
        })}
        actions={(
          <Button variant="outline-light" asChild>
            <Link to="/app/calendar">Open the calendar <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </Button>
        )}
      >
        <WeekStrip posts={posts} clientNames={clientNames} canCreate={!isClient} />
      </PageBand>

      {problem ? (
        <Link to="/app/settings/account?tab=meta" className="flex items-center gap-3 rounded-[20px] bg-rust-pale px-5 py-4 font-semibold text-rust">
          <CircleAlert className="h-5 w-5 shrink-0" aria-hidden />
          <span className="flex-1">{problem}</span>
          <span className="underline underline-offset-4">Renew it</span>
        </Link>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        {isClient && !hasCreativesQaAccess(membership) ? null : <section>
          <h2 className="mb-3 font-display text-xl font-semibold">{only ? `Waiting on you for ${only.name}` : 'Waiting on you'}</h2>
          {isLoading ? <div className="h-40 rounded-[20px] bg-neutral-100" /> : (
            <NeedsYou items={waiting} clientNames={clientNames} canApprove={canApprovePosts(membership)} actions={actions} />
          )}
        </section>}
        {isClient ? <RecentPosts posts={posts} /> : <section>
          <h2 className="mb-3 font-display text-xl font-semibold">Clients</h2>
          <ul className="divide-y divide-neutral-200 overflow-hidden rounded-[20px] border border-neutral-200 bg-white">
            {clients.map((client) => (
              <ClientRow
                key={client.id}
                client={client}
                pages={pagesLoaded ? pages.filter((page) => page.client_social_account_assignments.some((row) => row.client_id === client.id)) : [{ platform: 'facebook' }]}
                next={nextPosts.find((post) => post.client_id === client.id)}
                onOpen={() => openClient(client)}
              />
            ))}
          </ul>
        </section>}
      </div>
    </AppPage>
  );
}
