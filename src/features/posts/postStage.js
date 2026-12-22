import { getEffectivePublishStatus } from '../../lib/publishStatus.js';

/**
 * Where a post is on its way out. Approval and publishing are two columns in the
 * database; people think of them as one line, so every screen uses this.
 */
export const STAGES = {
  draft: { label: 'Draft', dot: 'bg-neutral-400', chip: 'bg-neutral-100 text-neutral-600' },
  review: { label: 'In review', dot: 'bg-honey', chip: 'bg-honey-light text-honey-dark' },
  changes: { label: 'Changes asked', dot: 'bg-coral', chip: 'bg-rust-pale text-rust' },
  approved: { label: 'Approved', dot: 'bg-[#97BDA4]', chip: 'bg-moss-pale text-moss' },
  scheduled: { label: 'Scheduled', dot: 'bg-ink', chip: 'bg-ink text-white' },
  publishing: { label: 'Publishing', dot: 'bg-honey', chip: 'bg-honey-light text-honey-dark' },
  published: { label: 'Published', dot: 'bg-moss', chip: 'bg-moss text-white' },
  failed: { label: 'Did not go out', dot: 'bg-rust', chip: 'bg-rust text-white' },
};

export const BOARD_STAGES = ['draft', 'review', 'changes', 'approved', 'scheduled'];

export function getPostStage(post) {
  const publish = getEffectivePublishStatus(post);
  if (publish !== 'draft') return publish;
  switch (post?.approval_status) {
    case 'pending': return 'review';
    case 'changes_requested': return 'changes';
    case 'approved': return 'approved';
    default: return 'draft';
  }
}

export function postTitle(post, max = 80) {
  const text = (post?.internal_name || post?.caption || 'Untitled post').trim().replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** When the post goes (or went) out, or null when no time is set. */
export function postTime(post) {
  if (post?.status === 'published') return post.published_at || post.scheduled_at || null;
  return post?.scheduled_at || null;
}

const byTime = (a, b) => Date.parse(postTime(a)) - Date.parse(postTime(b));

/** Posts that wait on a person, most urgent first. */
export function postsNeedingAction(posts, now = Date.now()) {
  const rank = { failed: 0, review: 1, changes: 2, approved: 3 };
  return posts
    .filter((post) => getPostStage(post) in rank)
    .map((post) => ({ post, stage: getPostStage(post), late: !!post.scheduled_at && Date.parse(post.scheduled_at) < now }))
    .sort((a, b) => (
      rank[a.stage] - rank[b.stage]
      || (Date.parse(a.post.scheduled_at) || Infinity) - (Date.parse(b.post.scheduled_at) || Infinity)
      || 0
    ));
}

export function upcomingPosts(posts, now = Date.now()) {
  return posts
    .filter((post) => post.status !== 'published' && post.scheduled_at && Date.parse(post.scheduled_at) >= now)
    .sort(byTime);
}

export function groupByStage(posts) {
  const groups = Object.fromEntries(Object.keys(STAGES).map((stage) => [stage, []]));
  posts.forEach((post) => groups[getPostStage(post)]?.push(post));
  return groups;
}
