-- Scheduled runs send the Vault secret "cron_secret". Edge functions check it
-- here, so it lives in one place and never has to be copied into the function
-- settings. An empty or missing secret never passes.
CREATE OR REPLACE FUNCTION public.is_cron_secret(candidate text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT length(coalesce(candidate, '')) >= 32 AND EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'cron_secret' AND decrypted_secret = candidate
  );
$$;

REVOKE ALL ON FUNCTION public.is_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_cron_secret(text) TO service_role;

-- Give the secret a random value if it was never set.
DO $$
DECLARE
  secret record;
BEGIN
  SELECT id, decrypted_secret INTO secret
  FROM vault.decrypted_secrets WHERE name = 'cron_secret';
  IF secret.id IS NULL THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'cron_secret');
  ELSIF coalesce(secret.decrypted_secret, '') = '' THEN
    PERFORM vault.update_secret(
      secret.id, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
  END IF;
END $$;
