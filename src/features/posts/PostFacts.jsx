import { Disclosure } from '@/components/ui/Disclosure';
import { useQueryClient } from '@tanstack/react-query';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { displayMember } from '@/lib/organization';
import { logPostActivity, schedulePost, unschedulePost, updateApprovalStatus, updatePost } from '@/lib/posts';
import { formatScheduledLabel, zonedLocalToUtc } from '@/lib/scheduleTime';
import { findAccountById, resolvePostAccounts } from '@/lib/socialAccounts';
import { showToast } from '@/lib/toast';
import { getPlatformPlacement, PLACEMENT_LABELS } from './platformOverrides';

const APPROVAL_OPTIONS = [['draft', 'Draft'], ['pending', 'In review'], ['changes_requested', 'Changes asked'], ['approved', 'Approved']];
const PUBLISH_OPTIONS = [['draft', 'Not scheduled'], ['scheduled', 'Scheduled'], ['published', 'Published'], ['failed', 'Did not go out']];

const RESULT_TEXT = { published: 'Live', failed: 'Did not go out', pending: 'Waiting', processing: 'Being prepared' };

function accountName(account, platform) {
  if (!account) return 'No account chosen';
  return platform === 'instagram' ? `@${account.username || account.name}` : account.name;
}

/** A per-platform time is kept as local time in the post's timezone. */
function platformTime(post, platform) {
  const own = post.platform_overrides?.[platform]?.scheduled_at;
  if (!own) return post.scheduled_at;
  return /Z|[+-]\d\d:\d\d$/.test(own) ? own : zonedLocalToUtc(own, post.schedule_timezone || 'UTC');
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-neutral-200 py-3 first:border-t-0">
      <dt className="w-28 shrink-0 text-sm text-neutral-500">{label}</dt>
      <dd className="min-w-0 flex-1 basis-48 break-words text-[15px]">{children}</dd>
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="h-11 w-full rounded-hyve-sm border border-neutral-200 bg-white px-3 text-sm md:h-10">
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  );
}

export function PostFacts({ post, accounts, members, isTeam, canFixStatus, onChanged }) {
  const queryClient = useQueryClient();
  const resolved = resolvePostAccounts(post, accounts);
  const platforms = ['facebook', 'instagram'].filter((platform) => post[`publish_${platform}`]);

  const save = async (action) => {
    try {
      await action();
      onChanged();
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    }
  };

  const setPublish = (value) => save(async () => {
    if (value === 'scheduled') {
      if (!post.scheduled_at) throw new Error('Pick a time for the post first.');
      await schedulePost(post.id, post.scheduled_at);
    } else if (value === 'draft' && post.status === 'scheduled') {
      await unschedulePost(post.id);
    } else {
      await updatePost(post.id, { status: value });
      await logPostActivity(post.id, 'status', `Publish state changed to ${value}`);
    }
  });

  return (
    <section className="rounded-[20px] border border-neutral-200 bg-white p-5" aria-label="Details">
      <h2 className="font-display text-xl font-semibold">Details</h2>
      <dl className="mt-2">
        {platforms.map((platform) => {
          const target = (post.post_targets || []).find((row) => row.platform === platform);
          const account = (target && findAccountById(accounts, target.social_account_id, platform)) || resolved[platform];
          const placement = getPlatformPlacement(post.platform_overrides, platform);
          const at = platformTime(post, platform);
          return (
            <Row key={platform} label={platform === 'facebook' ? 'Facebook' : 'Instagram'}>
              <span className="flex flex-wrap items-center gap-2">
                <PlatformChip platform={platform} iconOnly />
                <span className="font-medium">{accountName(account, platform)}</span>
                {placement !== 'feed' ? <span className="text-neutral-500">{PLACEMENT_LABELS[placement]}</span> : null}
              </span>
              <span className="mt-0.5 block text-sm text-neutral-600">
                {target && post.status !== 'draft' && RESULT_TEXT[target.status] && target.status !== 'pending' ? `${RESULT_TEXT[target.status]}. ` : ''}
                {at ? formatScheduledLabel(at, post.schedule_timezone) : 'No time picked'}
              </span>
              {target?.error_message ? <span className="mt-0.5 block text-sm text-rust">{target.error_message}</span> : null}
            </Row>
          );
        })}
        {post.first_comment ? <Row label="First comment">{post.first_comment}</Row> : null}
        {post.label ? <Row label="Label">{post.label}</Row> : null}
        {isTeam ? (
          <Row label="Looked after by">
            <select
              aria-label="Looked after by"
              value={post.assigned_to || ''}
              onChange={(event) => {
                const userId = event.target.value || null;
                save(async () => {
                  await updatePost(post.id, { assigned_to: userId });
                  await logPostActivity(post.id, 'assignee', userId ? 'Assignee updated' : 'Assignee cleared');
                });
              }}
              className="h-10 max-w-full rounded-hyve-sm border border-neutral-200 bg-white px-3 text-sm"
            >
              <option value="">Nobody yet</option>
              {members.map((member) => <option key={member.user_id} value={member.user_id}>{displayMember(member)}</option>)}
            </select>
          </Row>
        ) : null}
      </dl>
      {canFixStatus ? (
        <Disclosure className="border-t border-neutral-200 pt-2" summaryClassName="text-sm font-semibold text-neutral-600" label="Correct the status by hand">
          <div className="grid gap-3 pb-1 pt-2 sm:grid-cols-2">
            <Select label="Approval" value={post.approval_status || 'draft'} options={APPROVAL_OPTIONS} onChange={(value) => save(() => updateApprovalStatus(post.id, value))} />
            <Select label="Publishing" value={post.status} options={PUBLISH_OPTIONS} onChange={setPublish} />
          </div>
        </Disclosure>
      ) : null}
    </section>
  );
}
