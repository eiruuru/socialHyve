-- A Facebook connection is either a person's login, which Facebook ends after
-- about 90 days, or a system user of a Meta Business portfolio, which keeps
-- working until somebody removes it there.
ALTER TABLE public.workspace_meta_sessions
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'login'
  CHECK (kind IN ('login', 'business'));

-- Token columns stay hidden from the browser (see 053), so new columns need their own grant.
GRANT SELECT (kind) ON public.workspace_meta_sessions TO authenticated;
