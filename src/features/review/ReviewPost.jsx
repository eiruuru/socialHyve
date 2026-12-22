import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { getPostStage } from '@/features/posts/postStage';
import { normalizeMediaList } from '@/features/posts/previews/mediaUtils';
import { PlatformPreviewTabs } from '@/features/posts/previews/PlatformPreviewTabs';
import { formatTimezoneLabel } from '@/lib/scheduleTime';
import { cn } from '@/lib/utils';

const ANSWERED = {
  approved: 'Approved',
  scheduled: 'Approved and scheduled',
  publishing: 'Going out now',
  published: 'This one is live',
  failed: 'The team is working on this one',
};

function plannedFor(post) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: post.schedule_timezone || undefined, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(new Date(post.scheduled_at));
}

/** One post on a review link: what it will look like, and the answer beside it. */
export function ReviewPost({ post, number, busy, onAnswer }) {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const stage = getPostStage(post);
  const overrides = post.platform_overrides || {};
  const askedBefore = post.approval_status === 'changes_requested';

  const send = async (event) => {
    event.preventDefault();
    if (await onAnswer([post.id], 'changes', note)) {
      setAsking(false);
      setNote('');
    }
  };

  return (
    <article id={`post-${post.id}`} aria-label={`Post ${number}`} className="grid scroll-mt-4 items-start gap-5 border-t border-neutral-300 pt-6 first:border-0 first:pt-0 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-8">
      <PlatformPreviewTabs
        caption={post.caption}
        media={normalizeMediaList(post.post_media || [])}
        publishFacebook={post.publish_facebook}
        publishInstagram={post.publish_instagram}
        facebookCaption={overrides.facebook?.caption || undefined}
        instagramCaption={overrides.instagram?.caption || undefined}
        platformOverrides={overrides}
      />
      <div className="space-y-4 xl:sticky xl:top-6">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight">
            {post.scheduled_at ? plannedFor(post) : 'No time picked yet'}
          </h2>
          {post.scheduled_at ? <p className="mt-1 text-sm text-neutral-500">{formatTimezoneLabel(post.schedule_timezone)}</p> : null}
          {post.first_comment ? <p className="mt-2 text-sm text-neutral-600"><span className="font-semibold">First comment:</span> {post.first_comment}</p> : null}
        </div>

        {post.comments?.length ? (
          <ul className="space-y-3">
            {post.comments.map((comment) => (
              <li key={comment.id} className="text-[15px]">
                <span className="font-semibold">{comment.author_name || 'Earlier comment'}</span>
                <span className="block whitespace-pre-wrap break-words">{comment.body}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {!post.can_answer ? (
          <p className={cn('inline-flex items-center gap-2 rounded-full px-4 py-2 font-semibold', stage === 'failed' || askedBefore ? 'bg-honey-light text-honey-dark' : 'bg-moss-pale text-moss')}>
            {stage === 'failed' || askedBefore ? null : <Check className="h-4 w-4" aria-hidden />}
            {ANSWERED[stage] || 'You asked for changes'}
          </p>
        ) : asking ? (
          <form onSubmit={send} className="space-y-3">
            <Textarea autoFocus rows={4} maxLength={2000} aria-label="What should change?" placeholder="What should change?" value={note} onChange={(event) => setNote(event.target.value)} />
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || !note.trim()}>Send</Button>
              <Button variant="ghost" type="button" onClick={() => setAsking(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <>
            {askedBefore ? <p className="text-[15px] font-medium text-honey-dark">You asked for changes. The team will send it back to you here.</p> : null}
            <div className="flex flex-wrap gap-2 xl:flex-col xl:items-stretch">
              <Button size="lg" disabled={busy} onClick={() => onAnswer([post.id], 'approve')}>{askedBefore ? 'Approve it after all' : 'Approve'}</Button>
              <Button size="lg" variant="outline" disabled={busy} onClick={() => setAsking(true)}>{askedBefore ? 'Add something' : 'Ask for changes'}</Button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
