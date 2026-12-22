import { supabase } from './supabase';
import { logPostActivity, updateApprovalStatus } from './posts';

const LINK_DAYS = 30;

export function reviewLinkUrl(token) {
  return `${window.location.origin}/review/${token}`;
}

/**
 * One link a client can open without a login. Posts that are not in review yet
 * are sent for review first, so the client can answer all of them.
 */
export async function createReviewLink({ clientId, posts, note }) {
  const { data: link, error } = await supabase
    .from('review_links')
    .insert({
      client_id: clientId,
      token: crypto.randomUUID(),
      note: note?.trim() || null,
      expires_at: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select()
    .single();
  if (error) throw error;

  const { error: postsError } = await supabase
    .from('review_link_posts')
    .insert(posts.map((post) => ({ review_link_id: link.id, post_id: post.id })));
  if (postsError) {
    await revokeReviewLink(link.id).catch(() => {});
    throw postsError;
  }
  await Promise.all(posts.map(async (post) => {
    if (post.approval_status !== 'pending') await updateApprovalStatus(post.id, 'pending');
    await logPostActivity(post.id, 'review_link', 'Shared with the client in a review link');
  }));
  return link;
}

/** Links that still work, newest first. */
export async function listReviewLinks(clientId) {
  const { data, error } = await supabase
    .from('review_links')
    .select('id, token, note, created_at, expires_at, last_opened_at, review_link_posts(id, posts(id, status, approval_status))')
    .eq('client_id', clientId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function revokeReviewLink(id) {
  const { error } = await supabase.from('review_links').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
