-- One review link for many posts, answers signed with a name, and tighter rules
-- on what client logins can change. Adds only; no existing rows change.

-- ---------------------------------------------------------------------------
-- Who wrote a post, so the right person hears about answers.
-- Older posts stay empty and fall back to the workspace admins.
-- ---------------------------------------------------------------------------
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.posts ALTER COLUMN created_by SET DEFAULT auth.uid();

-- ---------------------------------------------------------------------------
-- Comments from review links have a name instead of a login. Until now the
-- database refused them because user_id was required, so they were lost.
-- ---------------------------------------------------------------------------
ALTER TABLE public.post_comments ADD COLUMN IF NOT EXISTS author_name text;
ALTER TABLE public.post_comments ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.post_comments DROP CONSTRAINT IF EXISTS post_comments_has_author;
ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_has_author
  CHECK (user_id IS NOT NULL OR coalesce(char_length(author_name), 0) BETWEEN 1 AND 80);

-- Signed-in people comment as themselves. Clients cannot write team-only notes.
DROP POLICY IF EXISTS post_comments_insert ON public.post_comments;
CREATE POLICY post_comments_insert ON public.post_comments FOR INSERT
  WITH CHECK (
    user_id = auth.uid() AND author_name IS NULL
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_id
        AND public.user_has_client_access(p.client_id)
        AND (visibility = 'client' OR public.user_is_org_team(p.client_id))
    )
  );

-- ---------------------------------------------------------------------------
-- Review links
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.review_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT gen_random_uuid()::text CHECK (char_length(token) >= 32),
  note text CHECK (char_length(note) <= 500),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  revoked_at timestamptz,
  last_opened_at timestamptz,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_link_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_link_id uuid NOT NULL REFERENCES public.review_links(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  UNIQUE (review_link_id, post_id)
);

CREATE INDEX IF NOT EXISTS review_links_client_idx ON public.review_links (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS review_link_posts_post_idx ON public.review_link_posts (post_id);

ALTER TABLE public.review_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_link_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS review_links_team ON public.review_links;
CREATE POLICY review_links_team ON public.review_links FOR ALL
  USING (public.user_is_org_team(client_id))
  WITH CHECK (public.user_is_org_team(client_id));

-- A link only ever holds posts of its own client.
DROP POLICY IF EXISTS review_link_posts_team ON public.review_link_posts;
CREATE POLICY review_link_posts_team ON public.review_link_posts FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.review_links l
    WHERE l.id = review_link_id AND public.user_is_org_team(l.client_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.review_links l
    JOIN public.posts p ON p.client_id = l.client_id
    WHERE l.id = review_link_id AND p.id = post_id AND public.user_is_org_team(l.client_id)
  ));

REVOKE ALL ON public.review_links, public.review_link_posts FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.review_links, public.review_link_posts TO authenticated;
GRANT ALL ON public.review_links, public.review_link_posts TO service_role;

-- ---------------------------------------------------------------------------
-- Client logins could edit, add or delete posts by calling the database
-- directly. Reviewers may answer and pick a time; guests only look.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS posts_all ON public.posts;
DROP POLICY IF EXISTS posts_select ON public.posts;
DROP POLICY IF EXISTS posts_insert ON public.posts;
DROP POLICY IF EXISTS posts_update ON public.posts;
DROP POLICY IF EXISTS posts_delete ON public.posts;
CREATE POLICY posts_select ON public.posts FOR SELECT USING (public.user_has_client_access(client_id));
CREATE POLICY posts_insert ON public.posts FOR INSERT WITH CHECK (public.user_is_org_team(client_id));
CREATE POLICY posts_delete ON public.posts FOR DELETE USING (public.user_is_org_team(client_id));
CREATE POLICY posts_update ON public.posts FOR UPDATE
  USING (
    public.user_is_org_team(client_id) OR EXISTS (
      SELECT 1 FROM public.client_members cm
      WHERE cm.client_id = posts.client_id AND cm.user_id = auth.uid() AND cm.role = 'creatives_qa'
    )
  )
  WITH CHECK (public.user_has_client_access(client_id));

CREATE OR REPLACE FUNCTION public.guard_client_post_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  answered public.posts;
  before public.posts;
BEGIN
  -- Server functions have no signed-in person; the team can change everything.
  IF auth.uid() IS NULL OR public.user_is_org_team(OLD.client_id) THEN
    RETURN NEW;
  END IF;
  -- Undo the columns a reviewer may change; anything else left over is refused.
  answered := NEW;
  answered.approval_status := OLD.approval_status;
  answered.status := OLD.status;
  answered.scheduled_at := OLD.scheduled_at;
  answered.schedule_timezone := OLD.schedule_timezone;
  answered.error_message := OLD.error_message;
  answered.updated_at := OLD.updated_at;
  -- Picking a time also moves the times set per platform.
  answered.platform_overrides := NEW.platform_overrides #- '{facebook,scheduled_at}' #- '{instagram,scheduled_at}';
  before := OLD;
  before.platform_overrides := OLD.platform_overrides #- '{facebook,scheduled_at}' #- '{instagram,scheduled_at}';
  IF answered IS DISTINCT FROM before
    OR (NEW.status IS DISTINCT FROM OLD.status
        AND (OLD.status IN ('publishing', 'published') OR NEW.status NOT IN ('draft', 'scheduled')))
    OR (NEW.approval_status IS DISTINCT FROM OLD.approval_status
        AND NEW.approval_status NOT IN ('approved', 'changes_requested')) THEN
    RAISE EXCEPTION 'Clients can approve, ask for changes and pick a time, nothing else.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_client_post_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS posts_guard_client_update ON public.posts;
CREATE TRIGGER posts_guard_client_update BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_post_update();
