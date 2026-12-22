import { getServiceClient } from './supabase.ts';

/** True for our own scheduled runs, which send the "cron_secret" from Vault. */
export async function verifyCronSecret(req: Request): Promise<boolean> {
  const sent = req.headers.get('x-cron-secret');
  if (!sent) return false;
  if (sent === Deno.env.get('CRON_SECRET')) return true;

  const { data, error } = await getServiceClient().rpc('is_cron_secret', { candidate: sent });
  if (error) console.error('Could not check the cron secret:', error.message);
  return data === true;
}
