-- How published posts did, per platform, and the monthly report a client opens
-- from a link. Numbers are written by the post-results function only.
CREATE TABLE IF NOT EXISTS public.post_results (
  post_target_id uuid PRIMARY KEY REFERENCES public.post_targets(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('facebook', 'instagram')),
  -- Empty means the platform did not tell us, which is not the same as zero.
  reach integer,
  views integer,
  likes integer,
  comments integer,
  shares integer,
  saves integer,
  permalink text,
  problem text,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_results_post_idx ON public.post_results (post_id);

CREATE TABLE IF NOT EXISTS public.client_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  month text NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  token text NOT NULL UNIQUE DEFAULT gen_random_uuid()::text CHECK (char_length(token) >= 32),
  note text CHECK (char_length(note) <= 1000),
  revoked_at timestamptz,
  last_opened_at timestamptz,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, month)
);

ALTER TABLE public.post_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY post_results_team ON public.post_results FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.posts p WHERE p.id = post_id AND public.user_is_org_team(p.client_id)
  ));
CREATE POLICY client_reports_team ON public.client_reports FOR ALL
  USING (public.user_is_org_team(client_id))
  WITH CHECK (public.user_is_org_team(client_id));

REVOKE ALL ON public.post_results, public.client_reports FROM anon, authenticated;
GRANT SELECT ON public.post_results TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.client_reports TO authenticated;
GRANT ALL ON public.post_results, public.client_reports TO service_role;
