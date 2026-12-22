export function verifyCronSecret(req: Request): boolean {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret) {
    console.error('CRON_SECRET is not set, so scheduled runs are refused.');
    return false;
  }
  return req.headers.get('x-cron-secret') === secret;
}
