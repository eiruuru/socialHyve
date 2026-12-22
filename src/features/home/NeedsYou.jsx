import { useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PostImage } from '@/features/posts/PostImage';
import { StageChip } from '@/features/posts/StageChip';
import { postTitle } from '@/features/posts/postStage';

const SHOWN = 6;

function reason(post, stage) {
  if (stage === 'failed') return post.error_message || 'Something went wrong while publishing.';
  if (!post.scheduled_at) return stage === 'approved' ? 'Approved, with no time picked yet.' : 'No time picked yet.';
  const when = new Date(post.scheduled_at);
  const distance = formatDistanceToNowStrict(when);
  if (when < new Date()) return `Its time passed ${distance} ago.`;
  return stage === 'approved' ? `Planned in ${distance}, but not scheduled yet.` : `Planned in ${distance}.`;
}

function NextStep({ post, stage, canApprove, actions }) {
  const [busy, setBusy] = useState(false);
  const run = async (action) => {
    setBusy(true);
    await action(post);
    setBusy(false);
  };
  if (stage === 'review' && canApprove) {
    return <Button size="sm" disabled={busy} onClick={() => run(actions.approve)}>Approve</Button>;
  }
  if (stage === 'failed') {
    return <Button size="sm" disabled={busy} onClick={() => run(actions.publish)}>Try again</Button>;
  }
  if (stage === 'review') return <Button size="sm" variant="outline" asChild><Link to={`/app/posts/${post.id}`}>Open</Link></Button>;
  return (
    <Button size="sm" variant="outline" asChild>
      <Link to={`/app/posts/${post.id}/edit`}>{stage === 'approved' ? 'Schedule' : 'Fix'}</Link>
    </Button>
  );
}

export function NeedsYou({ items, clientNames, canApprove, actions }) {
  if (!items.length) {
    return (
      <p className="rounded-[20px] border border-dashed border-neutral-300 px-6 py-10 text-center text-neutral-500">
        Nothing is waiting on you.
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-[20px] border border-neutral-200 bg-white">
      <ul className="divide-y divide-neutral-200">
        {items.slice(0, SHOWN).map(({ post, stage }) => (
          <li key={post.id} className="flex items-center gap-3 p-3 md:gap-4 md:p-4">
            <Link to={`/app/posts/${post.id}`} className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
              <PostImage post={post} showCount={false} className="h-16 w-16 shrink-0 rounded-[12px]" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate font-semibold">{postTitle(post, 48)}</span>
                  <StageChip stage={stage} />
                </span>
                <span className="mt-1 line-clamp-2 text-sm text-neutral-500">
                  {clientNames.get(post.client_id)}. {reason(post, stage)}
                </span>
              </span>
            </Link>
            <NextStep post={post} stage={stage} canApprove={canApprove} actions={actions} />
          </li>
        ))}
      </ul>
      {items.length > SHOWN ? (
        <Link to="/app/queue" className="block border-t border-neutral-200 px-4 py-3 text-center text-sm font-semibold text-honey-dark hover:bg-neutral-50">
          See all {items.length} on the board
        </Link>
      ) : null}
    </div>
  );
}
