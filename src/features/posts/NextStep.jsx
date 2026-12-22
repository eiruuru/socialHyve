import { useState } from 'react';
import { format } from 'date-fns';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { buildPostEditPath } from '@/features/posts/postNavUtils';
import { PublishNowButton, platformNames } from '@/features/posts/PublishNowButton';
import { PostSchedulePanel } from '@/features/review/PostSchedulePanel';

const when = (iso) => format(new Date(iso), "EEEE, MMMM d 'at' h:mm a");

function sentence(stage, post, { canApprove, canEdit, canSchedule }) {
  switch (stage) {
    case 'draft': return canEdit ? 'Still a draft. Send it for review when it is ready.' : 'Still being written.';
    case 'review': return canApprove ? 'This one is waiting for your answer.' : 'Waiting for approval.';
    case 'changes': return canEdit ? 'Changes were asked for. Read the comments, fix it, then send it back.' : 'You asked for changes. It comes back here once they are done.';
    case 'approved':
      if (!canSchedule) return 'Approved. The team picks the time.';
      return post.scheduled_at ? `Approved and planned for ${when(post.scheduled_at)}, but not scheduled yet.` : 'Approved. Pick a time to schedule it.';
    case 'scheduled': return `Goes out ${when(post.scheduled_at)}.`;
    case 'publishing': return 'Going out right now. This page updates by itself.';
    case 'published': return post.published_at ? `Went out ${when(post.published_at)}.` : 'This post is live.';
    case 'failed': return post.error_message || 'Something went wrong while publishing.';
    default: return '';
  }
}

/** The one thing to do next with this post, at the top of its page. */
export function NextStep({ post, stage, roles, actions, onSchedule, onUnschedule, clientTimezone, workspaceTimezone }) {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { canApprove, canEdit, canSchedule } = roles;

  const run = async (action) => {
    setBusy(true);
    const result = await action(post);
    setBusy(false);
    return result;
  };
  const button = (label, action, variant = 'default') => (
    <Button key={label} variant={variant} disabled={busy} onClick={() => run(action)}>{label}</Button>
  );
  const editLink = (label, variant = 'outline-light') => (
    <Button key={label} variant={variant} asChild><Link to={buildPostEditPath(post.id)}>{label}</Link></Button>
  );
  const timeButton = (label, variant = 'outline-light') => (
    <Button key={label} variant={variant} onClick={() => setPicking(true)}>{label}</Button>
  );
  const askButton = <Button key="ask" variant="outline-light" onClick={() => setAsking(true)}>Ask for changes</Button>;
  const inFuture = post.scheduled_at && Date.parse(post.scheduled_at) > Date.now() + 10 * 60 * 1000;

  const choices = {
    draft: canEdit && [button('Send for review', actions.sendForReview), editLink('Edit')],
    review: canApprove ? [button('Approve', actions.approve), askButton, canEdit && editLink('Edit')] : canEdit && [editLink('Edit')],
    changes: canEdit
      ? [editLink('Fix it', 'default'), button('Send back for review', actions.sendForReview, 'outline-light')]
      : canApprove && [button('Approve as it is', actions.approve)],
    approved: canSchedule && [
      inFuture ? button('Schedule it', onSchedule) : timeButton('Pick a time', 'default'),
      inFuture && timeButton('Change the time'),
      canEdit && editLink('Edit'),
      canEdit && <PublishNowButton key="publish" variant="outline-light" disabled={busy} where={platformNames(post)} onConfirm={() => run(actions.publish)} />,
    ],
    scheduled: canSchedule && [timeButton('Change the time', 'default'), canEdit && editLink('Edit'), button('Take off the schedule', onUnschedule, 'outline-light')],
    failed: canEdit && [button('Try again', actions.publish), editLink('Edit')],
    published: (post.post_targets || []).filter((target) => target.permalink).map((target) => (
      <Button key={target.id} variant="outline-light" asChild>
        <a href={target.permalink} target="_blank" rel="noopener noreferrer">
          See it on {target.platform === 'facebook' ? 'Facebook' : 'Instagram'} <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      </Button>
    )),
  }[stage];

  return (
    <div className="border-t border-white/15 pt-5">
      <p className="max-w-3xl text-lg font-medium">{sentence(stage, post, roles)}</p>
      {asking ? (
        <form
          className="mt-4 max-w-xl space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await run(() => actions.requestChanges(post, note))) {
              setAsking(false);
              setNote('');
            }
          }}
        >
          <Textarea autoFocus rows={3} aria-label="What should change?" placeholder="What should change?" value={note} onChange={(event) => setNote(event.target.value)} className="text-ink" />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || !note.trim()}>Send feedback</Button>
            <Button variant="outline-light" onClick={() => setAsking(false)}>Cancel</Button>
          </div>
        </form>
      ) : picking && ['approved', 'scheduled'].includes(stage) ? (
        <div className="mt-4 max-w-xl rounded-[20px] bg-white p-4 text-ink">
          <PostSchedulePanel
            post={post}
            clientTimezone={clientTimezone}
            workspaceTimezone={workspaceTimezone}
            onUpdated={() => { setPicking(false); actions.refresh(post.id); }}
            onCancel={() => setPicking(false)}
          />
        </div>
      ) : choices ? <div className="mt-4 flex flex-wrap gap-2 empty:hidden">{choices}</div> : null}
    </div>
  );
}
