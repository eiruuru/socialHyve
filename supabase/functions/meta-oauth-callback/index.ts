import { handleOptions, redirectResponse } from '../_shared/cors.ts';
import { getServiceClient, META_GRAPH } from '../_shared/supabase.ts';
import { fetchMetaName, saveMetaPages, saveMetaSession } from '../_shared/metaConnect.ts';
import {
  debugTokenInfo,
  fetchGrantedPages,
  getGrantedScopes,
  getGrantedScopesArray,
} from '../_shared/metaPages.ts';
import { releaseHeldPublishJobs } from '../_shared/publishRecovery.ts';

const META_APP_ID = Deno.env.get('META_APP_ID') || '';
const META_APP_SECRET = Deno.env.get('META_APP_SECRET') || '';
const META_REDIRECT_URI = Deno.env.get('META_REDIRECT_URI') || '';
const APP_URL = Deno.env.get('APP_URL') || 'http://localhost:5173';

function metaRedirect(params: Record<string, string>) {
  const search = new URLSearchParams({ tab: 'meta', ...params });
  return redirectResponse(`${APP_URL}/app/settings/account?${search}`);
}

async function exchangeCode(code: string): Promise<string> {
  const url = new URL(`${META_GRAPH}/oauth/access_token`);
  url.searchParams.set('client_id', META_APP_ID);
  url.searchParams.set('client_secret', META_APP_SECRET);
  url.searchParams.set('redirect_uri', META_REDIRECT_URI);
  url.searchParams.set('code', code);
  const res = await fetch(url);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.access_token;
}

async function getLongLivedToken(shortToken: string): Promise<{ token: string; expiresIn: number }> {
  const url = new URL(`${META_GRAPH}/oauth/access_token`);
  url.searchParams.set('grant_type', 'fb_exchange_token');
  url.searchParams.set('client_id', META_APP_ID);
  url.searchParams.set('client_secret', META_APP_SECRET);
  url.searchParams.set('fb_exchange_token', shortToken);
  const res = await fetch(url);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return { token: data.access_token, expiresIn: data.expires_in || 5184000 };
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  if (error) {
    return metaRedirect({ error });
  }

  if (!code || !state) {
    return metaRedirect({ error: 'missing_code' });
  }

  try {
    const service = getServiceClient();
    const { data: oauthState, error: stateErr } = await service
      .from('oauth_states')
      .select('*')
      .eq('state', state)
      .eq('provider', 'meta')
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (stateErr || !oauthState) {
      return metaRedirect({ error: 'invalid_state' });
    }

    await service.from('oauth_states').delete().eq('id', oauthState.id);

    const shortToken = await exchangeCode(code);
    const { token: longToken, expiresIn } = await getLongLivedToken(shortToken);
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    const appAccessToken = `${META_APP_ID}|${META_APP_SECRET}`;
    const workspaceId = oauthState.workspace_id;

    const pages = await fetchGrantedPages(longToken, appAccessToken);
    if (!pages.length) {
      const scopes = await getGrantedScopes(longToken, appAccessToken);
      const msg =
        'No Facebook Pages found after login. Pages managed in Meta Business require the business_management permission. ' +
        `Granted scopes: ${scopes}. Add business_management to your Login for Business configuration, set META_CONFIG_ID, and reconnect.`;
      return metaRedirect({ error: msg });
    }

    const tokenInfo = await debugTokenInfo(longToken, appAccessToken);
    const metaUserId = tokenInfo.userId || tokenInfo.profileId;
    if (!metaUserId) {
      throw new Error('Could not resolve Facebook user id from OAuth token.');
    }

    const sessionId = await saveMetaSession(service, {
      workspaceId,
      kind: 'login',
      metaUserId,
      name: await fetchMetaName(longToken, 'Facebook account'),
      token: longToken,
      expiresAt: tokenExpiresAt,
      scopes: await getGrantedScopesArray(longToken, appAccessToken),
    });
    await saveMetaPages(service, {
      workspaceId, sessionId, kind: 'login', pages, token: longToken, appAccessToken, expiresAt: tokenExpiresAt,
    });

    try {
      await releaseHeldPublishJobs(service, workspaceId);
    } catch {
      // The login is saved. Held posts retry on the next publish pass.
    }

    return metaRedirect({ connected: 'meta' });
  } catch (err) {
    const msg = encodeURIComponent((err as Error).message);
    return metaRedirect({ error: msg });
  }
});
