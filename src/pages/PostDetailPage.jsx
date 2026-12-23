import { useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { NextStep } from '@/features/posts/NextStep';
import { PostActivity } from '@/features/posts/PostActivity';
import { PostFacts } from '@/features/posts/PostFacts';
import { PostMoreMenu } from '@/features/posts/PostMoreMenu';
import { PostNavigation } from '@/features/posts/PostNavigation';
import { buildPostNavSearch } from '@/features/posts/postNavUtils';
import { getPostStage, postTitle } from '@/features/posts/postStage';
import { normalizeMediaList } from '@/features/posts/previews/mediaUtils';
import { PlatformPreviewTabs } from '@/features/posts/previews/PlatformPreviewTabs';
import { StageChip } from '@/features/posts/StageChip';
import { usePostActions } from '@/features/posts/usePostActions';
import { usePostNavigation } from '@/features/posts/usePostNavigation';
import { CommentThread } from '@/features/queue/CommentThread';
import { useClient } from '@/lib/clientContext';
import { canApprovePosts, canSchedulePosts } from '@/lib/clientRoles';
import { useMembership } from '@/lib/membershipContext';
import { displayMember, listOrganizationMembers } from '@/lib/organization';
import { PAGE_DESCRIPTIONS, truncateForTitle } from '@/lib/pageMeta';
import { getPost, listPostActivity, listSocialAccounts, schedulePost, unschedulePost } from '@/lib/posts';
import { showToast } from '@/lib/toast';
import { useFocusedPostPolling } from '@/lib/useLivePosts';
import { useWorkspace } from '@/lib/WorkspaceContext';

function backTarget(params) {
  if (params.get('nav') === 'queue') return { to: `/app/queue${buildPostNavSearch({ tab: params.get('tab') })}`, label: 'Approval board' };
  if (params.get('nav') === 'calendar') return { to: `/app/calendar${buildPostNavSearch({ month: params.get('month') })}`, label: 'Calendar' };
  return { to: '/app/home', label: 'Home' };
}

/** The post as a list already loaded it, so it opens at once while a fresh copy comes in. */
function findLoadedPost(queryClient, id) {
  for (const [, posts] of queryClient.getQueriesData({ queryKey: ['posts'] })) {
    const post = Array.isArray(posts) ? posts.find((item) => item.id === id) : null;
    if (post) return post;
  }
  return undefined;
}

export default function PostDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const back = backTarget(params);
  const membership = useMembership();
  const { clients, followClient } = useClient();
  const { workspace } = useWorkspace();
  const actions = usePostActions();
  const postNav = usePostNavigation(id);
  const isTeam = !membership.isClientOnly;
  const queryClient = useQueryClient();

  const { data: post, isLoading } = useQuery({ queryKey: ['post', id], queryFn: () => getPost(id), placeholderData: () => findLoadedPost(queryClient, id) });
  const { data: activity = [] } = useQuery({
    queryKey: ['post-activity', id],
    queryFn: () => listPostActivity(id, { clientView: !isTeam }),
  });
  const { data: members = [] } = useQuery({ queryKey: ['org-members'], queryFn: listOrganizationMembers });
  const { data: accounts = [] } = useQuery({
    queryKey: ['social-accounts', post?.client_id],
    queryFn: () => listSocialAccounts({ clientId: post.client_id }),
    enabled: !!post?.client_id,
  });
  useFocusedPostPolling(id, { enabled: true });

  useEffect(() => { followClient(post?.client_id); }, [post?.client_id, followClient]);

  useDocumentMeta({
    title: post ? truncateForTitle(postTitle(post)) : 'Post',
    description: PAGE_DESCRIPTIONS.postDetail,
  });

  const names = useMemo(() => new Map(members.map((member) => [member.user_id, displayMember(member)])), [members]);

  if (isLoading) return <div className="h-56 rounded-[24px] bg-neutral-200" aria-label="Loading the post" />;
  if (!post) return <EmptyHiveState title="This post is gone" description="It may have been deleted, or you no longer have access to it." />;

  const stage = getPostStage(post);
  const client = clients.find((item) => item.id === post.client_id);
  const roles = {
    canApprove: canApprovePosts(membership),
    canEdit: isTeam,
    canSchedule: canSchedulePosts(membership),
  };
  const overrides = post.platform_overrides || {};

  const quietly = (action, success) => async () => {
    try {
      await action();
      showToast({ title: success, variant: 'success' });
    } catch (err) {
      showToast({ title: 'That did not work', description: err.message, variant: 'error' });
    }
    actions.refresh(id);
  };

  return (
    <AppPage>
      <PageBand
        back={(
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Link to={back.to} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden /> {back.label}
            </Link>
            <StageChip stage={stage} className={stage === 'scheduled' ? 'bg-white text-ink' : undefined} />
          </div>
        )}
        title={postTitle(post)}
        subtitle={client?.name}
        actions={(
          <>
            <PostNavigation {...postNav} />
            {isTeam ? <PostMoreMenu post={post} backTo={back.to} /> : null}
          </>
        )}
      >
        <NextStep
          key={stage}
          post={post}
          stage={stage}
          roles={roles}
          actions={actions}
          onSchedule={quietly(() => schedulePost(id, post.scheduled_at), 'Post scheduled')}
          onUnschedule={quietly(() => unschedulePost(id), 'Taken off the schedule')}
          clientTimezone={client?.default_timezone}
          workspaceTimezone={workspace?.default_timezone}
        />
      </PageBand>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-2 xl:gap-6">
        <div className="lg:sticky lg:top-24">
          <PlatformPreviewTabs
            caption={post.caption}
            media={normalizeMediaList(post.post_media || [])}
            scheduledAt={post.scheduled_at}
            scheduleTimezone={post.schedule_timezone}
            publishFacebook={post.publish_facebook}
            publishInstagram={post.publish_instagram}
            facebookAccountId={post.facebook_account_id}
            instagramAccountId={post.instagram_account_id}
            clientId={post.client_id}
            currentPostId={post.id}
            facebookCaption={overrides.facebook?.caption || undefined}
            instagramCaption={overrides.instagram?.caption || undefined}
            platformOverrides={overrides}
          />
        </div>
        <div className="min-w-0 space-y-5">
          <CommentThread postId={id} teamView={isTeam} readOnly={!isTeam && !roles.canApprove} names={names} />
          <PostFacts
            post={post}
            accounts={accounts}
            members={members}
            isTeam={isTeam}
            canFixStatus={isTeam && roles.canApprove}
            onChanged={() => actions.refresh(id)}
          />
          <PostActivity activity={activity} />
        </div>
      </div>
    </AppPage>
  );
}
