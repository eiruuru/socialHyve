/**
 * Scheduled runs prove themselves with the service role key, which the cron
 * jobs send from Vault, or with CRON_SECRET when one is set.
 */
export function verifyCronSecret(req: Request): boolean {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (serviceKey && req.headers.get('Authorization') === `Bearer ${serviceKey}`) return true;

  const secret = Deno.env.get('CRON_SECRET');
  return Boolean(secret) && req.headers.get('x-cron-secret') === secret;
}
