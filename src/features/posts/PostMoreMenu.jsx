import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Copy, Link2, MoreHorizontal, Trash2 } from 'lucide-react';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { ShareReviewDialog } from '@/features/review/ShareReviewDialog';
import { deletePost, duplicatePost } from '@/lib/posts';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { buildPostEditPath } from './postNavUtils';
import { getPostStage } from './postStage';

/** Copy, share and delete: things you do to a post now and then. */
export function PostMoreMenu({ post, backTo }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const canShare = ['draft', 'review', 'changes'].includes(getPostStage(post));

  const run = async (action, failTitle) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      showToast({ title: failTitle, description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const copyPost = () => run(async () => {
    const copy = await duplicatePost(post.id);
    await queryClient.invalidateQueries({ queryKey: ['posts'] });
    showToast({ title: 'Copied. You are now on the new draft.', variant: 'success' });
    navigate(buildPostEditPath(copy.id));
  }, 'Could not copy the post');

  const remove = () => run(async () => {
    await deletePost(post.id);
    await queryClient.invalidateQueries({ queryKey: ['posts'] });
    showToast({ title: 'Post deleted', variant: 'success' });
    navigate(backTo);
  }, 'Could not delete the post');

  const items = [
    { label: 'Copy to a new draft', icon: Copy, onClick: copyPost },
    ...(canShare ? [{ label: 'Share with the client', icon: Link2, onClick: () => setSharing(true) }] : []),
    { label: 'Delete', icon: Trash2, onClick: () => setConfirming(true), className: 'text-rust' },
  ];

  return (
    <>
      <Menu
        align="right"
        label="More for this post"
        trigger={(props) => (
          <Button {...props} size="icon" variant="outline-light" disabled={busy} aria-label="More for this post">
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        )}
      >
        {(close) => items.map(({ label, icon: Icon, onClick, className }) => (
          <button key={label} type="button" className={cn(menuItemClass, className)} onClick={() => { close(); onClick(); }}>
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </Menu>
      <ShareReviewDialog open={sharing} onOpenChange={setSharing} clientId={post.client_id} initialPostIds={[post.id]} />
      <DialogRoot open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>
              {post.status === 'published'
                ? 'It goes away here for good. What is already on Facebook or Instagram stays there.'
                : 'It goes away for good, with its comments and history.'}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>Keep it</Button>
            <Button variant="destructive" onClick={remove} disabled={busy}>Delete</Button>
          </div>
        </DialogContent>
      </DialogRoot>
    </>
  );
}
