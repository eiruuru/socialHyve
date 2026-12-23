import { useState } from 'react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { HexAvatar } from '@/components/brand/HexAvatar';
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
        <Button type="submit" disabled={busy || !note.trim()}>Send</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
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
    <Button variant="outline" asChild><Link to={`/app/posts/${post.id}/edit${navSearch}`}>{label}</Link></Button>
  );

  const buttons = {
    draft: canEdit && (
      <>
        <Button variant="dark" disabled={busy} onClick={() => run(actions.sendForReview)}>Send for review</Button>
        {edit('Edit')}
      </>
    ),
    review: canApprove && (
      <>
        <Button disabled={busy} onClick={() => run(actions.approve)}>Approve</Button>
        <Button variant="outline" onClick={() => setAsking(true)}>Ask for changes</Button>
      </>
    ),
    changes: canEdit && edit('Fix it'),
    approved: canEdit ? edit('Pick a time') : <Button variant="outline" asChild><Link to={`/app/posts/${post.id}${navSearch}`}>Pick a time</Link></Button>,
    scheduled: null,
    failed: canEdit && (
      <>
        <Button disabled={busy} onClick={() => run(actions.publish)}>Try again</Button>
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

  const caption = (post.caption || '').trim();
  const to = `/app/posts/${post.id}${navSearch}`;

  return (
    <article className={cn('flex flex-col rounded-[20px] border bg-white p-3 md:p-4', selected ? 'border-ink ring-1 ring-ink' : 'border-neutral-200')}>
      <header className="flex items-center gap-2.5 pb-3">
        <HexAvatar name={clientName || ''} size={30} />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{clientName}</p>
        {post.publish_facebook ? <PlatformChip platform="facebook" iconOnly /> : null}
        {post.publish_instagram ? <PlatformChip platform="instagram" iconOnly /> : null}
        {onSelect ? (
          <label className="-my-2 -mr-2 flex h-11 w-11 cursor-pointer items-center justify-center">
            <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select ${title}`} className="h-5 w-5 cursor-pointer accent-ink" />
          </label>
        ) : null}
      </header>
      <div className="grid flex-1 grid-cols-[112px_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:grid-rows-[1fr_auto] 2xl:grid-cols-[220px_minmax(0,1fr)]">
        <Link to={to} tabIndex={-1} aria-hidden className="self-start sm:row-span-2">
          <PostImage post={post} className="aspect-square w-full rounded-[14px] [&_img]:object-contain [&_video]:object-contain" />
        </Link>
        <Link to={to} className="group block min-w-0">
          <p className="text-sm"><TimeLine post={post} stage={stage} /></p>
          <h3 className="mt-1 line-clamp-2 font-display text-lg font-semibold leading-snug underline-offset-4 group-hover:underline md:text-xl">{title}</h3>
          {caption && caption !== title ? <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-[15px] leading-relaxed text-neutral-700">{caption}</p> : null}
        </Link>
        {asking ? (
          <div className="col-span-2 sm:col-span-1 sm:col-start-2"><FeedbackForm onSend={(note) => actions.requestChanges(post, note)} onCancel={() => setAsking(false)} /></div>
        ) : buttons ? (
          <div className="col-span-2 flex gap-2 *:flex-1 sm:col-span-1 sm:col-start-2 sm:flex-wrap sm:*:flex-none">{buttons}</div>
        ) : null}
      </div>
    </article>
  );
}
