-- Saved hashtag sets per client, and a place for per-client settings
-- (brand voice, Canva folder). Adds only; nothing existing changes.

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.hashtag_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  tags text NOT NULL CHECK (char_length(tags) BETWEEN 1 AND 1000),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hashtag_sets_client_idx ON public.hashtag_sets (client_id, name);

ALTER TABLE public.hashtag_sets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hashtag_sets_team ON public.hashtag_sets;
CREATE POLICY hashtag_sets_team ON public.hashtag_sets FOR ALL
  USING (public.user_is_org_team(client_id) AND public.user_has_client_access(client_id))
  WITH CHECK (public.user_is_org_team(client_id) AND public.user_has_client_access(client_id));

REVOKE ALL ON public.hashtag_sets FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hashtag_sets TO authenticated;
