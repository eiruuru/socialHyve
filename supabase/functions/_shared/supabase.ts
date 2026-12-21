import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { readToken, writeToken } from './accountTokens.ts';

export function getServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return createClient(url, key);
}

export function getUserClient(authHeader: string | null): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  return createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader || '' } },
  });
}

export async function requireUser(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) throw new Error('Missing authorization');
  const supabase = getUserClient(authHeader);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Unauthorized');
  return { supabase, user };
}

export async function getWorkspaceForUser(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('workspaces')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Workspace not found');
  return data;
}

/** Organization for org members or owners (org id matches legacy workspace id). */
export async function getOrganizationForUser(supabase: SupabaseClient, userId: string) {
  const { data: member, error: memberErr } = await supabase
    .from('organization_members')
    .select('organization_id, organizations(id, name, owner_id)')
    .eq('user_id', userId)
    .maybeSingle();
  if (memberErr) throw memberErr;
  if (member?.organizations) return member.organizations;

  const { data: owned, error: ownedErr } = await supabase
    .from('organizations')
    .select('id, name, owner_id')
    .eq('owner_id', userId)
    .maybeSingle();
  if (ownedErr) throw ownedErr;
  if (owned) return owned;

  return getWorkspaceForUser(supabase, userId);
}


export async function getCanvaConnection(
  service: SupabaseClient,
  orgId: string,
  clientId?: string | null,
) {
  let query = service.from('canva_connections').select('*');
  if (clientId) {
    query = query.eq('client_id', clientId);
  } else {
    query = query.eq('workspace_id', orgId).is('client_id', null);
  }
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [accessToken, refreshToken] = await Promise.all([
    readToken(data.access_token as string),
    readToken(data.refresh_token as string),
  ]);
  return {
    ...data,
    access_token: accessToken,
    refresh_token: refreshToken,
  };
}

const CANVA_EXPIRY_SKEW_MS = 2 * 60 * 1000;
const CANVA_LOCK_WAIT_MS = 10_000;

function canvaTokenIsFresh(expiresAt: unknown, skewMs = CANVA_EXPIRY_SKEW_MS) {
  if (!expiresAt) return false;
  const ms = new Date(expiresAt as string).getTime();
  return Number.isFinite(ms) && ms - Date.now() > skewMs;
}

async function readCanvaConnectionRow(service: SupabaseClient, id: unknown) {
  const { data, error } = await service
    .from('canva_connections')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as Record<string, unknown> | null;
}

/**
 * Returns a usable Canva access token, refreshing it if it expires within two
 * minutes. Canva refresh tokens are single-use: if two requests refresh with
 * the same token, Canva revokes the connection. So only the request that
 * claims the row lock refreshes; others wait for its result.
 */
export async function getFreshCanvaAccessToken(
  service: SupabaseClient,
  connection: Record<string, unknown>,
) {
  if (canvaTokenIsFresh(connection.token_expires_at)) {
    return readToken(connection.access_token as string);
  }
  return refreshCanvaToken(service, connection);
}

export async function refreshCanvaToken(
  service: SupabaseClient,
  connection: Record<string, unknown>,
  { force = false }: { force?: boolean } = {},
) {
  const deadline = Date.now() + CANVA_LOCK_WAIT_MS;

  while (true) {
    const latest = await readCanvaConnectionRow(service, connection.id);
    if (!latest) throw new Error('Canva connection not found. Reconnect Canva.');
    if (!force && canvaTokenIsFresh(latest.token_expires_at)) {
      return readToken(latest.access_token as string);
    }

    const { data: claimed, error: claimErr } = await service
      .rpc('claim_canva_refresh', { conn_id: latest.id, lock_seconds: 30 });
    if (claimErr) throw claimErr;

    if (claimed) {
      try {
        return await performCanvaRefresh(service, latest);
      } finally {
        await service.from('canva_connections')
          .update({ refresh_locked_until: null })
          .eq('id', latest.id);
      }
    }

    if (Date.now() > deadline) {
      throw new Error('Canva token refresh is busy. Try again in a moment.');
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    force = false;
  }
}

async function performCanvaRefresh(
  service: SupabaseClient,
  connection: Record<string, unknown>,
) {
  const clientId = Deno.env.get('CANVA_CLIENT_ID') || '';
  const clientSecret = Deno.env.get('CANVA_CLIENT_SECRET') || '';
  const credentials = btoa(`${clientId}:${clientSecret}`);

  const refreshToken = await readToken(connection.refresh_token as string);
  const res = await fetch(`${CANVA_API}/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error_description || data.error || `Canva token refresh failed (${res.status})`;
    // 400/401 from the token endpoint means the grant is gone; only a reconnect fixes it.
    const dead = res.status === 400 || res.status === 401;
    await service.from('canva_connections').update({
      last_refresh_error: message,
      needs_reconnect: dead,
    }).eq('id', connection.id);
    throw new Error(dead ? `Canva connection expired. Reconnect Canva. (${message})` : message);
  }

  const expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString();
  await service.from('canva_connections').update({
    access_token: await writeToken(data.access_token),
    refresh_token: await writeToken(data.refresh_token || refreshToken),
    token_expires_at: expiresAt,
    last_refresh_error: null,
    needs_reconnect: false,
  }).eq('id', connection.id);

  return data.access_token as string;
}

export function randomString(length = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

export async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const META_GRAPH = 'https://graph.facebook.com/v21.0';
const CANVA_API = 'https://api.canva.com/rest/v1';

export { META_GRAPH, CANVA_API };
