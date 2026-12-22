-- Remembers an Instagram upload that is still processing, so the next queue run
-- carries on with it instead of uploading the file again.
ALTER TABLE public.post_targets ADD COLUMN IF NOT EXISTS publish_state jsonb;

-- 028 only took this away from PUBLIC. Supabase also grants new functions to
-- anon and authenticated by default, so anyone could write a notification to
-- any user. Only edge functions (service_role) call it.
REVOKE EXECUTE ON FUNCTION public.create_user_notification(uuid, text, text, text, text, text, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_user_notification(uuid, text, text, text, text, text, jsonb)
  TO service_role;
