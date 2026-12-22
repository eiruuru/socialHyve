import { useState } from 'react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { PostImage } from '@/features/posts/PostImage';
import { postTime, postTitle } from '@/features/posts/postStage';
import { cn } from '@/lib/utils';

const SOON_MS = 2 * 24 * 60 * 60 * 1000;

function TimeLine({ post, stage }) {
  const at = postTime(post);
  if (!at) return <span className="text-neutral-500">No time picked</span>;
  const left = Date.parse(at) - Date.now();
  const unfinished = !['scheduled', 'published', 'publishing', 'failed'].includes(stage);
  const label = format(new Date(at), 'EEE d MMM, h:mm a');
  if (unfinished && left < 0) return <span className="font-semibold text-rust">Late, was {label}</span>;
  return <span className={cn(unfinished && left < SOON_MS ? 'font-semibold text-rust' : 'text-neutral-600')}>{label}</span>;
}

function FeedbackForm({ onSend, onCancel }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        const sent = await onSend(note);
        setBusy(false);
        if (sent) onCancel();
      }}
    >
      <Textarea autoFocus rows={3} aria-label="What should change?" placeholder="What should change?" value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={busy || !note.trim()}>Send</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function BoardCard({ post, stage, clientName, navSearch, canApprove, canEdit, actions, selected, onSelect }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = postTitle(post, 70);
  const run = async (action) => {
    setBusy(true);
    await action(post);
    setBusy(false);
  };
  const edit = (label) => (
    <Button size="sm" variant="outline" asChild><Link to={`/app/posts/${post.id}/edit${navSearch}`}>{label}</Link></Button>
  );

  const buttons = {
    draft: canEdit && (
      <>
        <Button size="sm" variant="dark" disabled={busy} onClick={() => run(actions.sendForReview)}>Send for review</Button>
        {edit('Edit')}
      </>
    ),
    review: canApprove && (
      <>
        <Button size="sm" disabled={busy} onClick={() => run(actions.approve)}>Approve</Button>
        <Button size="sm" variant="outline" onClick={() => setAsking(true)}>Ask for changes</Button>
      </>
    ),
    changes: canEdit && edit('Fix it'),
    approved: edit('Schedule'),
    scheduled: null,
    failed: canEdit && (
      <>
        <Button size="sm" disabled={busy} onClick={() => run(actions.publish)}>Try again</Button>
        {edit('Edit')}
      </>
    ),
  }[stage];

  if (stage === 'failed') {
    return (
      <article className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
        <Link to={`/app/posts/${post.id}${navSearch}`} className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <PostImage post={post} className="h-16 w-16 shrink-0 rounded-[12px]" />
          <span className="min-w-0">
            <span className="block font-semibold">{title}</span>
            <span className="block text-sm text-neutral-600">{clientName}. {post.error_message || 'Something went wrong while publishing.'}</span>
          </span>
        </Link>
        {buttons ? <div className="flex gap-2">{buttons}</div> : null}
      </article>
    );
  }

  return (
    <article className={cn('relative overflow-hidden rounded-[16px] border bg-white', selected ? 'border-ink' : 'border-neutral-200')}>
      {onSelect ? (
        <label className="absolute left-1 top-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            checked={selected}
            onChange={onSelect}
            aria-label={`Select ${title}`}
            className="h-5 w-5 cursor-pointer accent-ink"
          />
        </label>
      ) : null}
      <Link to={`/app/posts/${post.id}${navSearch}`} className="block hover:bg-neutral-50">
        <PostImage post={post} className="aspect-[4/3] w-full" />
        <div className="space-y-1 p-3">
          <p className="line-clamp-2 font-semibold leading-snug">{title}</p>
          <p className="text-sm"><TimeLine post={post} stage={stage} /></p>
          <p className="flex items-center gap-1.5 text-sm text-neutral-500">
            {post.publish_facebook ? <PlatformChip platform="facebook" iconOnly /> : null}
            {post.publish_instagram ? <PlatformChip platform="instagram" iconOnly /> : null}
            <span className="truncate">{clientName}</span>
          </p>
        </div>
      </Link>
      {asking ? (
        <div className="px-3 pb-3"><FeedbackForm onSend={(note) => actions.requestChanges(post, note)} onCancel={() => setAsking(false)} /></div>
      ) : buttons ? <div className="flex flex-wrap gap-2 px-3 pb-3">{buttons}</div> : null}
    </article>
  );
}
