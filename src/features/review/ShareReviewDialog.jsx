import { useMemo, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { PostImage } from '@/features/posts/PostImage';
import { getPostStage, postTime, postTitle } from '@/features/posts/postStage';
import { StageChip } from '@/features/posts/StageChip';
import { useClient } from '@/lib/clientContext';
import { listPosts } from '@/lib/posts';
import { createReviewLink, listReviewLinks, reviewLinkUrl, revokeReviewLink } from '@/lib/reviewLinks';
import { showToast } from '@/lib/toast';

const SHAREABLE = ['review', 'changes', 'draft'];
const count = (n) => `${n} ${n === 1 ? 'post' : 'posts'}`;

async function copy(token) {
  try {
    await navigator.clipboard.writeText(reviewLinkUrl(token));
    showToast({ title: 'Link copied', variant: 'success' });
  } catch {
    showToast({ title: 'Could not copy it', description: 'Select the link and copy it by hand.', variant: 'error' });
  }
}

function SharedLinks({ clientId, onChanged }) {
  const { data: links = [] } = useQuery({ queryKey: ['review-links', clientId], queryFn: () => listReviewLinks(clientId) });
  if (!links.length) return null;
  const stop = async (link) => {
    try {
      await revokeReviewLink(link.id);
      onChanged();
    } catch (err) {
      showToast({ title: 'Could not switch it off', description: err.message, variant: 'error' });
    }
  };
  return (
    <section className="border-t border-neutral-200 pt-4">
      <h3 className="font-display text-lg font-semibold">Links that work now</h3>
      <ul className="mt-1 divide-y divide-neutral-200">
        {links.map((link) => {
          const posts = link.review_link_posts.map((row) => row.posts).filter(Boolean);
          const waiting = posts.filter((post) => getPostStage(post) === 'review').length;
          return (
            <li key={link.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <span className="min-w-0 flex-1 basis-48 text-sm">
                <span className="block font-semibold">{count(posts.length)}, {waiting ? `${waiting} waiting for an answer` : 'all answered'}</span>
                <span className="block text-neutral-500">
                  Shared {format(new Date(link.created_at), 'd MMM')}, {link.last_opened_at ? `opened ${formatDistanceToNow(new Date(link.last_opened_at), { addSuffix: true })}` : 'not opened yet'}
                </span>
              </span>
              <Button size="sm" variant="outline" onClick={() => copy(link.token)}>Copy</Button>
              <Button size="sm" variant="ghost" onClick={() => stop(link)}>Switch off</Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ShareReview({ clientId, initialPostIds }) {
  const queryClient = useQueryClient();
  const { clients } = useClient();
  const client = clients.find((item) => item.id === clientId);
  const { data: posts = [], isLoading } = useQuery({ queryKey: ['posts', clientId], queryFn: () => listPosts({ clientId }) });
  const [picked, setPicked] = useState(initialPostIds?.length ? initialPostIds : null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);

  const choices = useMemo(() => posts
    .filter((post) => SHAREABLE.includes(getPostStage(post)))
    .sort((a, b) => (Date.parse(postTime(a)) || Infinity) - (Date.parse(postTime(b)) || Infinity) || 0), [posts]);
  const inReview = choices.filter((post) => getPostStage(post) === 'review').map((post) => post.id);
  const chosenIds = picked ?? inReview;
  const chosen = choices.filter((post) => chosenIds.includes(post.id));
  const unsent = chosen.filter((post) => getPostStage(post) !== 'review').length;

  const refreshLinks = () => queryClient.invalidateQueries({ queryKey: ['review-links', clientId] });
  const toggle = (id) => setPicked(chosenIds.includes(id) ? chosenIds.filter((item) => item !== id) : [...chosenIds, id]);
  const create = async () => {
    setBusy(true);
    try {
      const made = await createReviewLink({ clientId, posts: chosen, note });
      setLink(made);
      navigator.clipboard?.writeText(reviewLinkUrl(made.token)).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['post'] });
      refreshLinks();
    } catch (err) {
      showToast({ title: 'Could not make the link', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (link) {
    const url = reviewLinkUrl(link.token);
    return (
      <>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Your link is ready</DialogTitle>
          <DialogDescription>
            Send it to {client?.name || 'your client'}. They need no login. You hear from us as soon as they answer. It works until {format(new Date(link.expires_at), 'd MMMM')}.
          </DialogDescription>
        </DialogHeader>
        <input readOnly aria-label="Review link" value={url} onFocus={(event) => event.target.select()} className="h-12 w-full rounded-[12px] border border-neutral-300 bg-neutral-50 px-3 font-mono text-sm" />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => copy(link.token)}><Copy className="h-4 w-4" aria-hidden /> Copy link</Button>
          <Button variant="outline" asChild><a href={url} target="_blank" rel="noopener noreferrer">See what they see <ExternalLink className="h-4 w-4" aria-hidden /></a></Button>
        </div>
      </>
    );
  }

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle className="font-display text-2xl">Share with {client?.name || 'your client'}</DialogTitle>
        <DialogDescription>One link for all these posts. They approve or ask for changes without a login.</DialogDescription>
      </DialogHeader>
      {isLoading ? <div className="h-40 rounded-[16px] bg-neutral-100" aria-label="Loading posts" /> : choices.length ? (
        <>
          <ul className="max-h-[38dvh] divide-y divide-neutral-200 overflow-y-auto rounded-[16px] border border-neutral-200">
            {choices.map((post) => (
              <li key={post.id}>
                <label className="flex min-h-16 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-neutral-50">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-ink" checked={chosenIds.includes(post.id)} onChange={() => toggle(post.id)} />
                  <PostImage post={post} showCount={false} className="h-12 w-12 shrink-0 rounded-[10px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{postTitle(post, 60)}</span>
                    <span className="block text-sm text-neutral-500">{postTime(post) ? format(new Date(postTime(post)), 'EEE d MMM, h:mm a') : 'No time picked'}</span>
                  </span>
                  <StageChip stage={getPostStage(post)} />
                </label>
              </li>
            ))}
          </ul>
          <div>
            <label htmlFor="review-note" className="mb-1.5 block text-sm font-semibold">Note for them, if you like</label>
            <Textarea id="review-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="These are the posts for next week. An answer by Thursday would be great." />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={create} disabled={busy || !chosen.length}>{busy ? 'Making the link…' : `Make a link for ${count(chosen.length)}`}</Button>
            {unsent ? <p className="text-sm text-neutral-500">{count(unsent)} will move to In review.</p> : null}
          </div>
        </>
      ) : <p className="rounded-[16px] bg-neutral-100 px-4 py-6 text-center text-neutral-600">No posts are waiting for an answer. Write one first, then share it here.</p>}
      <SharedLinks clientId={clientId} onChanged={refreshLinks} />
    </>
  );
}

/** Make one review link for many posts, and look after the links already out there. */
export function ShareReviewDialog({ open, onOpenChange, clientId, initialPostIds }) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl space-y-4">
        {open ? <ShareReview key={clientId} clientId={clientId} initialPostIds={initialPostIds} /> : null}
      </DialogContent>
    </DialogRoot>
  );
}
