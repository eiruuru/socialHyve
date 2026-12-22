import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, filterPostRecipients } from '../_shared/access.ts';
import { getServiceClient, requireUser } from '../_shared/supabase.ts';
import { createInAppNotifications } from '../_shared/workflowNotify.ts';

type NotificationInput = {
  userId?: string;
  event?: string;
  body?: string | null;
  metadata?: { postId?: string } | null;
};

// People can only send these, and the wording is always ours.
const EVENTS: Record<string, { type: string; title: string }> = {
  submitted_for_review: { type: 'workflow', title: 'Post submitted for review' },
  approved: { type: 'workflow', title: 'Post approved' },
  changes_requested: { type: 'workflow', title: 'Changes requested' },
  publish_success: { type: 'publish', title: 'Post published' },
  publish_failed: { type: 'publish', title: 'Publish failed' },
};
const MAX_NOTIFICATIONS = 50;
const MAX_BODY = 300;

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { supabase } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const input = (Array.isArray(body.notifications) ? body.notifications : [])
      .slice(0, MAX_NOTIFICATIONS) as NotificationInput[];

    const service = getServiceClient();
    const byPost = new Map<string, NotificationInput[]>();
    for (const item of input) {
      const postId = item?.metadata?.postId;
      if (!postId || !item.userId || !item.event || !EVENTS[item.event]) continue;
      byPost.set(postId, [...(byPost.get(postId) || []), item]);
    }

    let created = 0;
    for (const [postId, items] of byPost) {
      // Read as the signed-in person, so they can only notify about posts they can see.
      const { data: post } = await supabase
        .from('posts')
        .select('id, workspace_id, client_id')
        .eq('id', postId)
        .maybeSingle();
      if (!post) continue;

      const allowed = new Set(
        await filterPostRecipients(service, post, items.map((item) => item.userId as string)),
      );
      const rows = items.filter((item) => allowed.has(item.userId as string)).map((item) => ({
        userId: item.userId as string,
        type: EVENTS[item.event as string].type,
        event: item.event as string,
        title: EVENTS[item.event as string].title,
        body: item.body ? String(item.body).slice(0, MAX_BODY) : null,
        href: `/app/posts/${post.id}`,
        metadata: { postId: post.id },
      }));
      await createInAppNotifications(service, rows);
      created += rows.length;
    }

    return jsonResponse({ created });
  } catch (err) {
    return errorResponse(err);
  }
});
