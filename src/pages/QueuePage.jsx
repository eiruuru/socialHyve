import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, BandTabs, PageBand } from '@/components/shell/AppPage';
import { Button } from '@/components/ui/button';
import { ShareReviewDialog } from '@/features/review/ShareReviewDialog';
import { BoardCard } from '@/features/queue/BoardCard';
import { StagePath } from '@/features/queue/StagePath';
import { buildPostNavSearch } from '@/features/posts/postNavUtils';
import { BOARD_STAGES, STAGES, groupByStage } from '@/features/posts/postStage';
import { usePostActions } from '@/features/posts/usePostActions';
import { useClient } from '@/lib/clientContext';
import { canApprovePosts } from '@/lib/clientRoles';
import { useMembership } from '@/lib/membershipContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { listPosts } from '@/lib/posts';
import { useAllPosts } from '@/lib/useAllPosts';
import { useLivePosts } from '@/lib/useLivePosts';

const EMPTY = {
  draft: 'No drafts.',
  review: 'Nothing to review.',
  changes: 'No changes asked for.',
  approved: 'Nothing waiting for a time.',
  scheduled: 'Nothing scheduled.',
  published: 'Nothing published yet.',
};

const HINT = {
  draft: 'Still being written.',
  review: 'Waiting for a yes.',
  changes: 'Somebody asked for a fix.',
  approved: 'Good to go, but without a set time.',
  scheduled: 'These go out by themselves.',
  published: 'Already out, newest first.',
};

export default function QueuePage() {
  useDocumentMeta({ title: 'Approval board', description: PAGE_DESCRIPTIONS.queue });
  const { activeClient, clients } = useClient();
  const membership = useMembership();
  const actions = usePostActions();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState([]);
  const [approving, setApproving] = useState(false);
  const [sharing, setSharing] = useState(null);

  const clientId = activeClient?.id ?? membership.clientMemberships?.[0]?.clientId;
  const canSeeAll = clients.length > 1;
  const showAll = canSeeAll && params.get('scope') !== 'one';
  const canApprove = canApprovePosts(membership);
  const canEdit = membership.isOrgTeam && !membership.isClientOnly;

  const clientPosts = useQuery({
    queryKey: ['posts', clientId],
    queryFn: () => listPosts({ clientId }),
    enabled: !!clientId && !showAll,
    refetchInterval: 30000,
  });
  const allPosts = useAllPosts({ enabled: showAll });
  const { data: posts = [], isLoading } = showAll ? allPosts : clientPosts;
  useLivePosts(clientId, { enabled: !!clientId, showStatusToasts: true });

  const groups = useMemo(() => {
    const byStage = groupByStage(posts);
    byStage.published.sort((a, b) => Date.parse(b.published_at || b.scheduled_at) - Date.parse(a.published_at || a.scheduled_at));
    return byStage;
  }, [posts]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);

  const stages = [...(canEdit ? BOARD_STAGES : BOARD_STAGES.filter((name) => name !== 'draft')), 'published'];
  // Open on the reviews, or on the first step with posts. It stays there when the last one is approved.
  const [firstStage, setFirstStage] = useState(null);
  if (!isLoading && !firstStage) {
    setFirstStage(groups.review.length ? 'review' : stages.find((name) => groups[name].length) || 'review');
  }
  const requested = params.get('tab');
  const stage = stages.includes(requested) ? requested : firstStage || 'review';
  const shown = groups[stage];

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
    setSelected([]);
  };

  const chosen = groups.review.filter((post) => selected.includes(post.id));
  // A link holds one client's posts, so a mix of clients cannot be shared together.
  const chosenClients = new Set(chosen.map((post) => post.client_id));
  const shareFrom = chosen.length ? (chosenClients.size === 1 ? chosen[0].client_id : null) : clientId;
  const approveChosen = async () => {
    setApproving(true);
    await actions.approve(chosen);
    setSelected([]);
    setApproving(false);
  };

  const canSelect = stage === 'review' && (canApprove || canEdit);

  const renderCard = (post, cardStage) => (
    <BoardCard
      key={post.id}
      post={post}
      stage={cardStage}
      clientName={clientNames.get(post.client_id)}
      navSearch={buildPostNavSearch({ nav: 'queue', tab: cardStage })}
      canApprove={canApprove}
      canEdit={canEdit}
      actions={actions}
      selected={selected.includes(post.id)}
      onSelect={cardStage === 'review' && canSelect ? () => setSelected((current) => (
        current.includes(post.id) ? current.filter((id) => id !== post.id) : [...current, post.id]
      )) : undefined}
    />
  );

  return (
    <AppPage>
      <PageBand
        title="Approval board"
        subtitle={groups.review.length ? `${groups.review.length} ${groups.review.length === 1 ? 'post is' : 'posts are'} waiting for a yes.` : 'Nothing is waiting for a yes.'}
        actions={(
          <>
            {chosen.length && canApprove ? <Button onClick={approveChosen} disabled={approving}>Approve {chosen.length} selected</Button> : null}
            {canEdit && shareFrom ? (
              <Button variant={chosen.length ? 'outline-light' : 'default'} onClick={() => setSharing({ clientId: shareFrom, postIds: chosen.map((post) => post.id) })}>
                {chosen.length ? `Share ${chosen.length} with the client` : 'Share with a client'}
              </Button>
            ) : null}
          </>
        )}
      >
        <div className="space-y-4">
          {canSeeAll ? (
            <BandTabs
              label="Which clients"
              tabs={[{ id: 'all', label: 'All clients' }, { id: 'one', label: activeClient?.name || 'This client' }]}
              value={showAll ? 'all' : 'one'}
              onChange={(id) => update({ scope: id === 'one' ? 'one' : null })}
            />
          ) : null}
          <StagePath stages={stages} groups={groups} value={stage} onChange={(id) => update({ tab: id })} />
        </div>
      </PageBand>

      {sharing ? <ShareReviewDialog open onOpenChange={() => setSharing(null)} clientId={sharing.clientId} initialPostIds={sharing.postIds} /> : null}

      {groups.failed.length ? (
        <section className="rounded-[20px] bg-rust-pale px-4 py-3 md:px-5">
          <h2 className="font-display text-lg font-semibold text-rust">Did not go out</h2>
          <div className="divide-y divide-rust/15">{groups.failed.map((post) => renderCard(post, 'failed'))}</div>
        </section>
      ) : null}

      {isLoading ? <div className="h-96 rounded-[20px] bg-neutral-100" aria-label="Loading the board" /> : shown.length ? (
        <section aria-labelledby="stage-title">
          <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
            <h2 id="stage-title" className="font-display text-xl font-semibold">
              {STAGES[stage].label} <span className="font-sans text-base font-normal text-neutral-600">{HINT[stage]}</span>
            </h2>
            {canSelect && shown.length > 1 ? (
              <Button variant="ghost" onClick={() => setSelected(chosen.length === shown.length ? [] : shown.map((post) => post.id))}>
                {chosen.length === shown.length ? 'Select none' : 'Select all'}
              </Button>
            ) : null}
          </div>
          <div className="grid gap-4 lg:grid-cols-2 min-[1800px]:grid-cols-3">{shown.map((post) => renderCard(post, stage))}</div>
        </section>
      ) : <EmptyHiveState title={EMPTY[stage]} />}
    </AppPage>
  );
}
