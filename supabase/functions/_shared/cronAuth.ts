/**
 * True for our own scheduled runs. The cron jobs send the project's service
 * role key from Vault. It can be an older key than the one this function was
 * given, so when they differ, Supabase itself says whether the key is valid:
 * only a service role key may read the user list.
 */
export async function verifyCronSecret(req: Request): Promise<boolean> {
  const secret = Deno.env.get('CRON_SECRET');
  if (secret && req.headers.get('x-cron-secret') === secret) return true;

  const key = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!key) return false;
  if (key === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return true;

  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/admin/users?page=1&per_page=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  await res.body?.cancel();
  return res.status === 200;
}
