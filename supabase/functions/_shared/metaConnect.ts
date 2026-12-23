import type { getServiceClient } from './supabase.ts';
import { META_GRAPH } from './supabase.ts';
import { encryptAccountTokenFields } from './accountTokens.ts';
import { debugTokenType, resolvePageAccessToken, type MetaPage } from './metaPages.ts';

type Service = ReturnType<typeof getServiceClient>;

/** What a connection needs before it can post to Facebook and Instagram. */
export const PUBLISH_PERMISSIONS = [
  'business_management',
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'instagram_basic',
  'instagram_content_publish',
];

export async function fetchMetaName(token: string, fallback: string): Promise<string> {
  const res = await fetch(`${META_GRAPH}/me?fields=name&access_token=${encodeURIComponent(token)}`);
  const data = await res.json().catch(() => ({}));
  return (data.name as string) || fallback;
}

/** Create or update a connection and return its id. */
export async function saveMetaSession(service: Service, session: {
  workspaceId: string;
  kind: 'login' | 'business';
  metaUserId: string;
  name: string;
  token: string;
  expiresAt: string | null;
  scopes: string[];
}): Promise<string> {
  const now = new Date().toISOString();
  const { data, error } = await service
    .from('workspace_meta_sessions')
    .upsert({
      workspace_id: session.workspaceId,
      kind: session.kind,
      meta_user_id: session.metaUserId,
      meta_user_name: session.name,
      ...await encryptAccountTokenFields({ user_access_token: session.token }),
      token_expires_at: session.expiresAt,
      granted_scopes: session.scopes,
      connection_status: 'connected',
      last_refresh_error: null,
      last_checked_at: now,
      updated_at: now,
    }, { onConflict: 'workspace_id,meta_user_id' })
    .select('id')
    .single();
  if (error || !data) throw error || new Error('Could not save the Facebook connection');
  return data.id as string;
}

/** Pages that a working Business connection already looks after. */
async function pagesHeldByBusiness(service: Service, workspaceId: string): Promise<Set<string>> {
  const { data, error } = await service
    .from('social_accounts')
    .select('page_id, workspace_meta_sessions!inner(kind, connection_status)')
    .eq('workspace_id', workspaceId)
    .eq('workspace_meta_sessions.kind', 'business')
    .eq('workspace_meta_sessions.connection_status', 'connected');
  if (error) throw error;
  return new Set((data || []).map((row) => String(row.page_id)));
}

/**
 * Save the pages a connection can reach, with their Instagram accounts. A page
 * that is already known keeps its row, so its client and posts stay linked.
 */
export async function saveMetaPages(service: Service, {
  workspaceId, sessionId, kind, pages, token, appAccessToken, expiresAt,
}: {
  workspaceId: string;
  sessionId: string;
  kind: 'login' | 'business';
  pages: MetaPage[];
  token: string;
  appAccessToken: string;
  expiresAt: string | null;
}): Promise<number> {
  // A personal login ends after 90 days, so it never takes a page back from the portfolio.
  const held = kind === 'login' ? await pagesHeldByBusiness(service, workspaceId) : new Set<string>();
  let saved = 0;

  for (const page of pages) {
    if (held.has(page.id)) continue;

    let pageToken = page.access_token!;
    if (await debugTokenType(pageToken, appAccessToken) !== 'PAGE') {
      pageToken = await resolvePageAccessToken(page.id, token, appAccessToken);
    }
    const shared = {
      workspace_id: workspaceId,
      meta_session_id: sessionId,
      page_id: page.id,
      token_expires_at: expiresAt,
      ...await encryptAccountTokenFields({ access_token: pageToken, page_access_token: pageToken }),
    };

    const { error: fbErr } = await service.from('social_accounts').upsert({
      ...shared,
      platform: 'facebook',
      external_id: page.id,
      name: page.name,
      username: page.name,
      profile_picture_url: page.picture?.data?.url || null,
    }, { onConflict: 'workspace_id,platform,external_id' });
    if (fbErr) throw fbErr;
    saved += 1;

    const igUserId = page.instagram_business_account?.id ? String(page.instagram_business_account.id) : null;
    if (!igUserId) continue;

    // The page's own link is enough to publish, so a failed profile lookup
    // must not store an account without an id.
    const res = await fetch(
      `${META_GRAPH}/${igUserId}?fields=id,username,profile_picture_url&access_token=${encodeURIComponent(pageToken)}`,
    );
    const profile = await res.json().catch(() => ({}));
    const { data: known } = await service.from('social_accounts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('platform', 'instagram')
      .eq('external_id', igUserId)
      .maybeSingle();

    const { error: igErr } = await service.from('social_accounts').upsert({
      ...shared,
      platform: 'instagram',
      external_id: igUserId,
      ig_user_id: igUserId,
      ...(known ? {} : { name: `Instagram ${igUserId}` }),
      ...(profile.error || !profile.username ? {} : {
        name: profile.username,
        username: profile.username,
        profile_picture_url: profile.profile_picture_url || null,
      }),
    }, { onConflict: 'workspace_id,platform,external_id' });
    if (igErr) throw igErr;
    saved += 1;
  }

  // Pages this connection can no longer reach are kept, with their client links
  // and posts. They are only removed when someone disconnects.
  return saved;
}
