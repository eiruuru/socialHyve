import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { errorResponse, HttpError } from '../_shared/access.ts';
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient } from '../_shared/supabase.ts';
import { notifyReviewAnswer } from '../_shared/workflowNotify.ts';

type Decision = 'approve' | 'changes';
type Post = Record<string, unknown> & { id: string; status: string; approval_status: string };
type Review = {
  client: { id: string; name: string } | null;
  note: string | null;
  createdBy: string | null;
  /** Approval states an answer may change. */
  open: string[];
  posts: Post[];
  done: () => Promise<void>;
};

const MAX_NAME = 80;
const MAX_COMMENT = 2000;
/** Only what the page shows. Nothing about accounts, errors or people. */
const POST_FIELDS = `id, client_id, workspace_id, caption, internal_name, first_comment, platform_overrides,
  publish_facebook, publish_instagram, status, approval_status, scheduled_at, published_at, schedule_timezone,
  created_by, assigned_to, post_media(id, public_url, mime_type, sort_order)`;
const PRIVATE_FIELDS = ['client_id', 'workspace_id', 'created_by', 'assigned_to'];

async function loadLink(service: SupabaseClient, token: string): Promise<Review | null> {
  const { data: link, error } = await service
    .from('review_links')
    .select(`id, note, created_by, clients(id, name), review_link_posts(posts(${POST_FIELDS}))`)
    .eq('token', token)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!link) return null;
  return {
    client: link.clients as unknown as Review['client'],
    note: link.note,
    createdBy: link.created_by,
    open: ['pending', 'changes_requested'],
    // Posts the team took back to draft stay out of sight.
    posts: (link.review_link_posts as unknown as { posts: Post | null }[])
      .map((row) => row.posts)
      .filter((post): post is Post => Boolean(post) && post!.approval_status !== 'draft'),
    done: async () => {},
  };
}

/** Links made before one link could hold many posts. They work for one answer. */
async function loadOldLink(service: SupabaseClient, token: string): Promise<Review | null> {
  const { data: row, error } = await service
    .from('post_review_tokens')
    .select(`created_by, posts(${POST_FIELDS}, clients(id, name))`)
    .eq('token', token)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!row?.posts) return null;
  const { clients, ...post } = row.posts as unknown as Post & { clients: Review['client'] };
  const review: Review = {
    client: clients,
    note: null,
    createdBy: row.created_by,
    open: ['draft', 'pending', 'changes_requested'],
    posts: [post as Post],
    done: async () => {
      await service.from('post_review_tokens').update({ used_at: new Date().toISOString() }).eq('token', token);
      review.open = [];
    },
  };
  return review;
}

async function describe(service: SupabaseClient, review: Review) {
  const ids = review.posts.map((post) => post.id);
  const { data: comments, error } = await service
    .from('post_comments')
    .select('id, post_id, body, author_name, created_at')
    .in('post_id', ids)
    .eq('visibility', 'client')
    .order('created_at');
  if (error) throw error;

  const time = (post: Post) => Date.parse(String(post.scheduled_at || '')) || Infinity;
  return {
    client: review.client?.name || null,
    note: review.note,
    posts: [...review.posts].sort((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b))).map((post) => ({
      ...Object.fromEntries(Object.entries(post).filter(([key]) => !PRIVATE_FIELDS.includes(key))),
      can_answer: canAnswer(post, review),
      comments: (comments || []).filter((comment) => comment.post_id === post.id)
        .map(({ id, body, author_name, created_at }) => ({ id, body, author_name, created_at })),
    })),
  };
}

const canAnswer = (post: Post, review: Review) => post.status === 'draft' && review.open.includes(post.approval_status);

async function answer(service: SupabaseClient, review: Review, body: Record<string, unknown>) {
  const name = String(body.name || '').trim().slice(0, MAX_NAME);
  const decision = body.decision as Decision;
  const comment = String(body.comment || '').trim().slice(0, MAX_COMMENT);
  const wanted = Array.isArray(body.postIds) ? body.postIds.map(String) : [];
  if (!name) throw new HttpError(400, 'Please add your name.');
  if (decision !== 'approve' && decision !== 'changes') throw new HttpError(400, 'Pick approve or ask for changes.');
  if (decision === 'changes' && !comment) throw new HttpError(400, 'Please write what should change.');

  const posts = review.posts.filter((post) => wanted.includes(post.id) && canAnswer(post, review));
  if (!posts.length) throw new HttpError(409, 'This was already answered. Reload the page to see the latest.');

  const approval = decision === 'approve' ? 'approved' : 'changes_requested';
  // The team may have changed a post since it was read, so only waiting ones are answered.
  const { data: updated, error } = await service
    .from('posts')
    .update({ approval_status: approval })
    .in('id', posts.map((post) => post.id))
    .eq('status', 'draft')
    .in('approval_status', review.open)
    .select('id');
  if (error) throw error;
  const answered = posts.filter((post) => updated.some((row) => row.id === post.id));
  if (!answered.length) throw new HttpError(409, 'This was already answered. Reload the page to see the latest.');

  if (comment) {
    const { error: commentError } = await service.from('post_comments').insert(answered.map((post) => ({
      post_id: post.id, author_name: name, body: comment, visibility: 'client',
    })));
    if (commentError) throw commentError;
  }
  await service.from('post_activity').insert(answered.map((post) => ({
    post_id: post.id,
    action: 'review_link',
    detail: `${name} ${decision === 'approve' ? 'approved this' : 'asked for changes'} from a review link`,
  })));
  await review.done();
  await notifyReviewAnswer(service, {
    posts: answered, name, approved: decision === 'approve', comment,
    clientName: review.client?.name || 'your client', linkCreator: review.createdBy,
  }).catch((err) => console.error('review notification failed', err));

  answered.forEach((post) => { post.approval_status = approval; });
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || '');
    if (!token) throw new HttpError(400, 'This link is incomplete.');

    const service = getServiceClient();
    const review = await loadLink(service, token) || await loadOldLink(service, token);
    if (!review) throw new HttpError(404, 'This link has ended or was switched off.');

    if (body.action === 'answer') {
      await answer(service, review, body);
    } else {
      await service.from('review_links').update({ last_opened_at: new Date().toISOString() }).eq('token', token);
    }
    return jsonResponse(await describe(service, review));
  } catch (err) {
    return errorResponse(err);
  }
});
