import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, HttpError, userCan } from '../_shared/access.ts';
import { getServiceClient, requireUser } from '../_shared/supabase.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') || '';
const INVITE_FROM_EMAIL = Deno.env.get('INVITE_FROM_EMAIL') || 'onboarding@resend.dev';
const APP_URL = Deno.env.get('APP_URL') || 'http://localhost:5173';

const ALLOWED_ORIGINS = [APP_URL, 'https://socialhyve.app', 'https://www.socialhyve.app'];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inviteLink(type: string, token: string, appOrigin?: string) {
  const param = type === 'organization' ? 'invite' : 'clientInvite';
  // Only link to our own site, whatever address the request names.
  const base = (appOrigin && ALLOWED_ORIGINS.includes(appOrigin) ? appOrigin : APP_URL).replace(/\/$/, '');
  return `${base}/app/login?${param}=${token}`;
}

function formatClientRole(role: string): string {
  if (role === 'creatives_qa' || role === 'approver') return 'Creatives QA';
  if (role === 'guest' || role === 'viewer') return 'Guest';
  return role;
}

function buildHtml({
  inviterName,
  targetName,
  role,
  link,
  type,
}: {
  inviterName: string;
  targetName: string;
  role: string;
  link: string;
  type: string;
}) {
  const context = type === 'organization'
    ? `join <strong>${targetName}</strong> on socialHyve`
    : `review posts for <strong>${targetName}</strong>`;
  return `
    <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="font-family: Baloo 2, sans-serif;">You're invited</h2>
      <p>${inviterName} invited you to ${context} as <strong>${role}</strong>.</p>
      <p><a href="${link}" style="display:inline-block;background:#F6A600;color:#1a1a1a;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Accept invite</a></p>
      <p style="font-size:12px;color:#666;">Or copy this link: ${link}</p>
      <p style="font-size:12px;color:#666;">This invite expires in 7 days.</p>
    </div>
  `;
}

/** The invite itself says who gets the email, never the request. */
async function loadInvite(type: string, token: string) {
  const service = getServiceClient();
  const isOrg = type === 'organization';
  const { data, error } = await service
    .from(isOrg ? 'organization_invites' : 'client_invites')
    .select(isOrg ? 'email, role, organization_id, organizations(name)' : 'email, role, client_id, clients(name)')
    .eq('token', token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as Record<string, unknown>;
  const target = (isOrg ? row.organizations : row.clients) as { name?: string } | null;
  return {
    email: String(row.email),
    role: String(row.role || ''),
    targetId: String(isOrg ? row.organization_id : row.client_id),
    targetName: target?.name || '',
  };
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { supabase, user } = await requireUser(req);
    if (!RESEND_API_KEY) {
      return jsonResponse({ skipped: true, reason: 'Email not configured' });
    }

    const body = await req.json().catch(() => ({}));
    const { type, token, appOrigin } = body;
    if (!['organization', 'client'].includes(type) || !token) {
      return jsonResponse({ error: 'type and token required' }, 400);
    }

    const invite = await loadInvite(type, String(token));
    const allowed = invite && await userCan(
      supabase,
      type === 'organization' ? 'user_can_manage_team' : 'user_can_manage_client_invites',
      type === 'organization' ? { org_id: invite.targetId } : { cid: invite.targetId },
    );
    if (!invite || !allowed) throw new HttpError(404, 'Invite not found.');
    const { email, targetName, role } = invite;

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();
    const inviterName = profile?.full_name || user.email;

    const link = inviteLink(type, token, appOrigin as string | undefined);
    const html = buildHtml({
      inviterName: escapeHtml(inviterName || 'Someone'),
      targetName: escapeHtml(targetName || 'socialHyve'),
      role: type === 'client' ? formatClientRole(role || 'creatives_qa') : (role || 'member'),
      link,
      type,
    });

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: INVITE_FROM_EMAIL,
        to: [email],
        subject: `You're invited to ${targetName || 'socialHyve'}`,
        html,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return jsonResponse({ error: err.message || 'Failed to send email' }, 502);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
});
