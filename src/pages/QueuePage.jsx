import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, BandTabs, PageBand } from '@/components/shell/AppPage';
import { Button } from '@/components/ui/button';
import { ShareReviewDialog } from '@/features/review/ShareReviewDialog';
import { BoardCard } from '@/features/queue/BoardCard';
import { buildPostNavSearch } from '@/features/posts/postNavUtils';
import { BOARD_STAGES, STAGES, groupByStage } from '@/features/posts/postStage';
import { StageDot } from '@/features/posts/StageChip';
import { usePostActions } from '@/features/posts/usePostActions';
import { useClient } from '@/lib/clientContext';
import { canApprovePosts } from '@/lib/clientRoles';
import { DEVICE_TIERS, useDeviceTier } from '@/lib/deviceTier';
import { useMembership } from '@/lib/membershipContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { listPosts } from '@/lib/posts';
import { useAllPosts } from '@/lib/useAllPosts';
import { useLivePosts } from '@/lib/useLivePosts';
import { cn } from '@/lib/utils';

const EMPTY = {
  draft: 'No drafts.',
  review: 'Nothing to review.',
  changes: 'No changes asked for.',
  approved: 'Nothing waiting for a time.',
  scheduled: 'Nothing scheduled.',
  published: 'Nothing published yet.',
};

export default function QueuePage() {
  useDocumentMeta({ title: 'Approval board', description: PAGE_DESCRIPTIONS.queue });
  const isPhone = useDeviceTier() === DEVICE_TIERS.MOBILE;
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

  const stages = canEdit ? BOARD_STAGES : BOARD_STAGES.filter((stage) => stage !== 'draft');
  const requested = params.get('tab');
  const showPublished = requested === 'published';
  const phoneStage = [...stages, 'published'].includes(requested) ? requested : 'review';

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

  const renderCard = (post, stage) => (
    <BoardCard
      key={post.id}
      post={post}
      stage={stage}
      clientName={clientNames.get(post.client_id)}
      navSearch={buildPostNavSearch({ nav: 'queue', tab: stage })}
      canApprove={canApprove}
      canEdit={canEdit}
      actions={actions}
      selected={selected.includes(post.id)}
      onSelect={stage === 'review' && (canApprove || canEdit) ? () => setSelected((current) => (
        current.includes(post.id) ? current.filter((id) => id !== post.id) : [...current, post.id]
      )) : undefined}
    />
  );

  const tabs = isPhone
    ? [...stages, 'published'].map((stage) => ({ id: stage, label: STAGES[stage].label, count: stage === 'published' ? 0 : groups[stage].length }))
    : [{ id: 'board', label: 'In progress' }, { id: 'published', label: 'Published' }];
  const gridStage = isPhone ? phoneStage : showPublished ? 'published' : null;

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BandTabs
            label="Which posts"
            tabs={tabs}
            value={isPhone ? phoneStage : showPublished ? 'published' : 'board'}
            onChange={(id) => update({ tab: id === 'board' ? null : id })}
          />
          {canSeeAll ? (
            <BandTabs
              label="Which clients"
              tabs={[{ id: 'all', label: 'All clients' }, { id: 'one', label: activeClient?.name || 'This client' }]}
              value={showAll ? 'all' : 'one'}
              onChange={(id) => update({ scope: id === 'one' ? 'one' : null })}
            />
          ) : null}
        </div>
      </PageBand>

      {sharing ? <ShareReviewDialog open onOpenChange={() => setSharing(null)} clientId={sharing.clientId} initialPostIds={sharing.postIds} /> : null}

      {groups.failed.length ? (
        <section className="rounded-[20px] bg-rust-pale px-4 py-3 md:px-5">
          <h2 className="font-display text-lg font-semibold text-rust">Did not go out</h2>
          <div className="divide-y divide-rust/15">{groups.failed.map((post) => renderCard(post, 'failed'))}</div>
        </section>
      ) : null}

      {isLoading ? <div className="h-96 rounded-[20px] bg-neutral-100" aria-label="Loading the board" /> : gridStage ? (
        groups[gridStage].length ? (
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">{groups[gridStage].map((post) => renderCard(post, gridStage))}</div>
        ) : <EmptyHiveState title={EMPTY[gridStage]} />
      ) : (
        <div className="-mx-6 overflow-x-auto px-6 pb-2 xl:-mx-8 xl:px-8">
          <div className={cn('grid items-start gap-3', stages.length === 5 ? 'min-w-[1120px] grid-cols-5' : 'min-w-[900px] grid-cols-4')}>
            {stages.map((stage) => (
              <section key={stage} className="rounded-[20px] bg-neutral-100 p-2.5" aria-label={STAGES[stage].label}>
                <h2 className="flex items-center gap-2 px-1.5 pb-2.5 pt-1 text-sm font-semibold">
                  <StageDot stage={stage} />
                  {STAGES[stage].label}
                  <span className="ml-auto font-mono text-xs font-medium text-neutral-500">{groups[stage].length}</span>
                </h2>
                <div className="space-y-2.5">
                  {groups[stage].length ? groups[stage].map((post) => renderCard(post, stage)) : (
                    <p className="px-1.5 pb-3 text-sm text-neutral-500">{EMPTY[stage]}</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </AppPage>
  );
}
