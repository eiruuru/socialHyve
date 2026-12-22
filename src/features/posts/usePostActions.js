import { useQueryClient } from '@tanstack/react-query';
import { addPostComment, publishPostNow, updateApprovalStatus } from '@/lib/posts';
import { listWorkflowApproverUserIds } from '@/lib/organization';
import { getPostAuthorUserIds, notifyWorkflowEvent } from '@/lib/profile';
import { showToast } from '@/lib/toast';
import { canTransitionApproval } from '@/features/queue/approvalTransitions';

/** Approve, ask for changes, send for review and publish: one place for every screen. */
export function usePostActions() {
  const queryClient = useQueryClient();

  const refresh = (postId) => {
    queryClient.invalidateQueries({ queryKey: ['posts'] });
    if (postId) {
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
      queryClient.invalidateQueries({ queryKey: ['post-activity', postId] });
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
    }
  };

  const run = async (action, failTitle) => {
    try {
      return await action();
    } catch (err) {
      showToast({ title: failTitle, description: err.message, variant: 'error' });
      return false;
    }
  };

  const approve = (posts) => run(async () => {
    const list = [posts].flat().filter((post) => canTransitionApproval(post.approval_status || 'draft', 'approved'));
    if (!list.length) {
      showToast({ title: 'Nothing to approve here', variant: 'error' });
      return false;
    }
    const results = await Promise.allSettled(list.map((post) => updateApprovalStatus(post.id, 'approved')));
    const done = list.filter((_, i) => results[i].status === 'fulfilled');
    done.forEach((post) => {
      notifyWorkflowEvent({ event: 'approved', postId: post.id, recipientUserIds: getPostAuthorUserIds(post) }).catch(() => {});
    });
    refresh(list.length === 1 ? list[0].id : null);
    const failed = list.length - done.length;
    if (done.length) showToast({ title: done.length === 1 ? 'Post approved' : `${done.length} posts approved`, variant: 'success' });
    if (failed) showToast({ title: `${failed} could not be approved`, description: 'Try those again.', variant: 'error' });
    return failed === 0;
  }, 'Could not approve');

  const requestChanges = (post, note) => run(async () => {
    const text = note.trim();
    if (!text) {
      showToast({ title: 'Write what should change', variant: 'error' });
      return false;
    }
    await addPostComment(post.id, text, 'client');
    if (post.approval_status !== 'changes_requested') await updateApprovalStatus(post.id, 'changes_requested');
    refresh(post.id);
    showToast({ title: 'Feedback sent', variant: 'success' });
    notifyWorkflowEvent({ event: 'changes_requested', postId: post.id, recipientUserIds: getPostAuthorUserIds(post) }).catch(() => {});
    return true;
  }, 'Could not send the feedback');

  const sendForReview = (post) => run(async () => {
    await updateApprovalStatus(post.id, 'pending');
    refresh(post.id);
    showToast({ title: 'Sent for review', variant: 'success' });
    listWorkflowApproverUserIds()
      .then((recipientUserIds) => notifyWorkflowEvent({ event: 'submitted_for_review', postId: post.id, recipientUserIds }))
      .catch(() => {});
    return true;
  }, 'Could not send it for review');

  const publish = (post) => run(async () => {
    showToast({ title: 'Publishing…', variant: 'info' });
    try {
      const result = await publishPostNow(post.id);
      showToast({ title: result.title, description: result.description, variant: 'success' });
      return true;
    } finally {
      refresh(post.id);
    }
  }, 'The post did not go out');

  return { approve, requestChanges, sendForReview, publish, refresh };
}
