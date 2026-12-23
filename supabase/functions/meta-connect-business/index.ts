import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { getOrganizationForUser, getServiceClient, requireUser } from '../_shared/supabase.ts';
import { readToken } from '../_shared/accountTokens.ts';
import { assertWorkspaceAdmin } from '../_shared/billing.ts';
import { debugTokenInfo, fetchGrantedPages, getGrantedScopesArray } from '../_shared/metaPages.ts';
import { fetchMetaName, PUBLISH_PERMISSIONS, saveMetaPages, saveMetaSession } from '../_shared/metaConnect.ts';
import { releaseHeldPublishJobs } from '../_shared/publishRecovery.ts';

const APP_ACCESS_TOKEN = `${Deno.env.get('META_APP_ID') || ''}|${Deno.env.get('META_APP_SECRET') || ''}`;

/**
 * Connect a Meta Business portfolio with the token of one of its system users,
 * or read its pages again: { token } or { sessionId }. The token is checked,
 * stored encrypted and never sent back.
 */
Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { supabase, user } = await requireUser(req);
    const org = await getOrganizationForUser(supabase, user.id) as { id: string };
    const service = getServiceClient();
    await assertWorkspaceAdmin(service, user.id, org.id, 'Only the owner and admins can connect Facebook.');

    const body = await req.json().catch(() => ({}));
    const token = body.sessionId
      ? await savedToken(service, org.id, String(body.sessionId))
      : String(body.token || '').trim();
    if (!token) return jsonResponse({ error: 'Paste the token from Meta Business first.' }, 400);

    const info = await debugTokenInfo(token, APP_ACCESS_TOKEN);
    if (!info.ok || info.isValid === false) {
      return jsonResponse({
        error: 'Facebook does not accept this token. Make sure you picked the socialHyve app when you generated it, and that you copied all of it.',
      }, 400);
    }
    if (info.type !== 'SYSTEM_USER') {
      return jsonResponse({ error: 'This token belongs to a person, so it would run out. Generate it for a system user instead.' }, 400);
    }

    const scopes = await getGrantedScopesArray(token, APP_ACCESS_TOKEN);
    const missing = PUBLISH_PERMISSIONS.filter((scope) => !scopes.includes(scope));
    if (missing.length) {
      return jsonResponse({ error: `This token may not post yet. Generate a new one and also tick: ${missing.join(', ')}.` }, 400);
    }

    const pages = await fetchGrantedPages(token, APP_ACCESS_TOKEN);
    if (!pages.length) {
      return jsonResponse({ error: 'The system user has no pages yet. Press Assign assets in Meta Business, tick your pages with full access, and try again.' }, 400);
    }

    const expiresAt = info.expiresAt ? new Date(info.expiresAt * 1000).toISOString() : null;
    const sessionId = await saveMetaSession(service, {
      workspaceId: org.id,
      kind: 'business',
      metaUserId: info.userId || info.profileId || 'business',
      name: await fetchMetaName(token, 'Meta Business'),
      token,
      expiresAt,
      scopes,
    });
    const accounts = await saveMetaPages(service, {
      workspaceId: org.id, sessionId, kind: 'business', pages, token, appAccessToken: APP_ACCESS_TOKEN, expiresAt,
    });
    // Posts that waited for a new login can go out now.
    await releaseHeldPublishJobs(service, org.id).catch(() => {});

    return jsonResponse({ accounts, expiresAt });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 400);
  }
});

async function savedToken(service: ReturnType<typeof getServiceClient>, workspaceId: string, sessionId: string) {
  const { data } = await service
    .from('workspace_meta_sessions')
    .select('user_access_token')
    .eq('id', sessionId)
    .eq('workspace_id', workspaceId)
    .eq('kind', 'business')
    .maybeSingle();
  if (!data?.user_access_token) throw new Error('This connection is gone. Connect it again with a new token.');
  return await readToken(data.user_access_token as string);
}
