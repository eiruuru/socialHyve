import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, filterPostRecipients, HttpError, isServiceCall } from '../_shared/access.ts';
import { getServiceClient, requireUser } from '../_shared/supabase.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') || '';
const INVITE_FROM_EMAIL = Deno.env.get('INVITE_FROM_EMAIL') || 'onboarding@resend.dev';
const APP_URL = Deno.env.get('APP_URL') || 'http://localhost:5173';

type WorkflowEvent =
  | 'submitted_for_review'
  | 'approved'
  | 'changes_requested'
  | 'publish_failed'
  | 'meta_reconnect_required'
  | 'meta_renewal_due';

/** Events a signed-in person can trigger. The rest come from our own functions. */
const USER_EVENTS: WorkflowEvent[] = ['submitted_for_review', 'approved', 'changes_requested'];

const EVENT_LABELS: Record<WorkflowEvent, string> = {
  submitted_for_review: 'Submitted for review',
  approved: 'Approved',
  changes_requested: 'Changes requested',
  publish_failed: 'Publish failed',
  meta_reconnect_required: 'Reconnect Facebook',
  meta_renewal_due: 'Renew your Facebook connection',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shouldNotify(profile: Record<string, unknown>, event: WorkflowEvent): boolean {
  if (!profile.email_notifications_enabled) return false;
  const prefs = (profile.notification_preferences || {}) as Record<string, boolean>;
  // Both Facebook reminders share one switch in Settings.
  const key = event === 'meta_renewal_due' ? 'meta_reconnect_required' : event;
  return prefs[key] !== false;
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const fromService = isServiceCall(req);
    const session = fromService ? null : await requireUser(req);

    if (!RESEND_API_KEY) {
      return jsonResponse({ skipped: true, reason: 'Email not configured' });
    }

    const body = await req.json().catch(() => ({}));
    const event = body.event as WorkflowEvent;
    const postId = body.postId as string;
    let recipientUserIds = (Array.isArray(body.recipientUserIds) ? body.recipientUserIds : []) as string[];

    if (!EVENT_LABELS[event] || !recipientUserIds.length) {
      return jsonResponse({ error: 'event and recipientUserIds required' }, 400);
    }

    if (!fromService && !USER_EVENTS.includes(event)) {
      throw new HttpError(403, 'This email cannot be sent from here.');
    }

    const service = getServiceClient();

    if (event === 'meta_reconnect_required' || event === 'meta_renewal_due') {
      const renewal = event === 'meta_renewal_due';
      const accountNameRaw = String(body.accountName || 'Facebook account').replace(/[\r\n]+/g, ' ');
      const accountName = escapeHtml(accountNameRaw);
      const detail = escapeHtml(String(body.detail || 'Reconnect Meta so scheduled posts can publish.'));
      const link = `${APP_URL}/app/settings/account?tab=meta`;
      const { data: profiles } = await service
        .from('profiles')
        .select('id, email, full_name, email_notifications_enabled, notification_preferences')
        .in('id', recipientUserIds);

      const sent: string[] = [];
      for (const profile of profiles || []) {
        if (!profile.email || !shouldNotify(profile, event)) continue;
        const html = `
          <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
            <h2 style="font-family: Baloo 2, sans-serif;">${EVENT_LABELS[event]}</h2>
            <p><strong>${accountName}</strong> ${renewal
              ? 'needs a quick renewal to keep scheduled posts going out.'
              : 'needs to be reconnected before scheduled posts can publish.'}</p>
            <p>${detail}</p>
            <p><a href="${link}" style="display:inline-block;background:#F6A600;color:#1a1a1a;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">${renewal ? 'Renew now' : 'Reconnect Facebook'}</a></p>
          </div>
        `;
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: INVITE_FROM_EMAIL,
            to: [profile.email],
            subject: `[socialHyve] ${EVENT_LABELS[event]}: ${accountNameRaw}`,
            html,
          }),
        });
        if (res.ok) sent.push(profile.email);
      }
      return jsonResponse({ ok: true, sent: sent.length });
    }

    if (!postId) {
      return jsonResponse({ error: 'event, postId, and recipientUserIds required' }, 400);
    }
    // People read the post with their own access, so they can only email about posts they can see.
    const { data: post } = await (session?.supabase || service)
      .from('posts')
      .select('id, internal_name, caption, client_id, workspace_id, clients(name)')
      .eq('id', postId)
      .maybeSingle();

    if (!post) return jsonResponse({ error: 'Post not found' }, 404);
    recipientUserIds = await filterPostRecipients(service, post, recipientUserIds);

    const { data: profiles } = await service
      .from('profiles')
      .select('id, email, full_name, email_notifications_enabled, notification_preferences')
      .in('id', recipientUserIds);

    const postTitle = post.internal_name || (post.caption ? `${post.caption.slice(0, 60)}…` : 'Post');
    const clientName = (post.clients as { name?: string } | null)?.name || 'your client';
    const safeTitle = escapeHtml(postTitle);
    const safeClient = escapeHtml(clientName);
    const link = `${APP_URL}/app/posts/${postId}`;
    const sent: string[] = [];

    for (const profile of profiles || []) {
      if (!profile.email || !shouldNotify(profile, event)) continue;

      const html = `
        <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
          <h2 style="font-family: Baloo 2, sans-serif;">${EVENT_LABELS[event]}</h2>
          <p><strong>${safeTitle}</strong> for ${safeClient}: ${EVENT_LABELS[event].toLowerCase()}.</p>
          <p><a href="${link}" style="display:inline-block;background:#F6A600;color:#1a1a1a;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Open post</a></p>
        </div>
      `;

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: INVITE_FROM_EMAIL,
          to: [profile.email],
          subject: `[socialHyve] ${EVENT_LABELS[event]}: ${postTitle.replace(/[\r\n]+/g, ' ')}`,
          html,
        }),
      });

      if (res.ok) sent.push(profile.email);
    }

    return jsonResponse({ ok: true, sent: sent.length });
  } catch (err) {
    return errorResponse(err);
  }
});
