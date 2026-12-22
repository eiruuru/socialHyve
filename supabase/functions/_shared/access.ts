import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { jsonResponse } from './cors.ts';
import { requireUser } from './supabase.ts';

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorResponse(err: unknown) {
  const message = (err as Error).message || 'Something went wrong';
  if (err instanceof HttpError) return jsonResponse({ error: message }, err.status);
  const signedOut = message === 'Unauthorized' || message === 'Missing authorization';
  return jsonResponse({ error: message }, signedOut ? 401 : 500);
}

/** True for calls from our own functions, which send the service role key. */
export function isServiceCall(req: Request): boolean {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  return Boolean(key) && req.headers.get('Authorization') === `Bearer ${key}`;
}

/** Runs one of the database access checks as the signed-in person. */
export async function userCan(
  supabase: SupabaseClient,
  check: string,
  args: Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc(check, args);
  if (error) throw error;
  return data === true;
}

/** Signed in, and on the agency team that looks after this client. */
export async function requireClientTeam(req: Request, clientId: string | null | undefined) {
  const session = await requireUser(req);
  if (!clientId || !await userCan(session.supabase, 'user_is_org_team', { cid: clientId })) {
    throw new HttpError(403, 'You do not have access to this client.');
  }
  return session;
}

/** Signed in, and either on the team or a member of this client. */
export async function requireClientAccess(req: Request, clientId: string | null | undefined) {
  const session = await requireUser(req);
  if (!clientId || !await userCan(session.supabase, 'user_has_client_access', { cid: clientId })) {
    throw new HttpError(403, 'You do not have access to this client.');
  }
  return session;
}

/** Signed in, and able to see a client that this social account is linked to. */
export async function requireSocialAccountAccess(req: Request, account: Record<string, unknown>) {
  const session = await requireUser(req);
  const { data, error } = await session.supabase
    .from('client_social_account_assignments')
    .select('client_id')
    .eq('social_account_id', account.id)
    .limit(1);
  if (error) throw error;
  if (data?.length) return session;
  if (await userCan(session.supabase, 'user_is_organization_team', { org_id: account.workspace_id })) {
    return session;
  }
  throw new HttpError(403, 'You do not have access to this account.');
}

/** Keeps only people who belong to the organization or client behind a post. */
export async function filterPostRecipients(
  service: SupabaseClient,
  post: { workspace_id?: string | null; client_id?: string | null },
  userIds: string[],
): Promise<string[]> {
  const allowed = new Set<string>();
  if (post.workspace_id) {
    const [{ data: org }, { data: members }] = await Promise.all([
      service.from('organizations').select('owner_id').eq('id', post.workspace_id).maybeSingle(),
      service.from('organization_members').select('user_id').eq('organization_id', post.workspace_id),
    ]);
    if (org?.owner_id) allowed.add(org.owner_id);
    for (const member of members || []) allowed.add(member.user_id);
  }
  if (post.client_id) {
    const { data: members } = await service
      .from('client_members')
      .select('user_id')
      .eq('client_id', post.client_id);
    for (const member of members || []) allowed.add(member.user_id);
  }
  return [...new Set(userIds)].filter((id) => allowed.has(id));
}
