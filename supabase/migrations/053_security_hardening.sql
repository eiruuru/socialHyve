-- Security hardening (2026-12 audit). Changes access rules only; no rows are
-- changed or deleted.
--
-- 1. Billing fields on organizations can only be written by the service role
--    (Creem webhook / admin edge functions), never from the browser.
-- 2. Only org owners/admins can update organization settings.
-- 3. organization_members: members can no longer add people, change roles or
--    make themselves owner from the browser. Membership changes go through the
--    existing edge functions (service role). The owner can still create their
--    own owner row, and anyone can leave an organization.

-- ── 1. Protect billing + ownership columns ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.organizations_protect_billing()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND (
       NEW.plan IS DISTINCT FROM OLD.plan
    OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
    OR NEW.creem_customer_id IS DISTINCT FROM OLD.creem_customer_id
    OR NEW.creem_subscription_id IS DISTINCT FROM OLD.creem_subscription_id
    OR NEW.subscription_current_period_end IS DISTINCT FROM OLD.subscription_current_period_end
    OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
  ) THEN
    RAISE EXCEPTION 'Billing and ownership fields can only be changed by the billing system'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organizations_protect_billing ON public.organizations;
CREATE TRIGGER organizations_protect_billing
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.organizations_protect_billing();

CREATE OR REPLACE FUNCTION public.organizations_protect_billing_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.plan := NULL;
    NEW.subscription_status := 'none';
    NEW.creem_customer_id := NULL;
    NEW.creem_subscription_id := NULL;
    NEW.subscription_current_period_end := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organizations_protect_billing_insert ON public.organizations;
CREATE TRIGGER organizations_protect_billing_insert
  BEFORE INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.organizations_protect_billing_insert();

-- ── 2. Only owners/admins update organization settings ──────────────────────
DROP POLICY IF EXISTS organizations_update ON public.organizations;
CREATE POLICY organizations_update ON public.organizations FOR UPDATE
  USING (public.user_is_org_admin(id))
  WITH CHECK (public.user_is_org_admin(id));

-- ── 3. organization_members ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.user_owns_org(org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = org_id AND o.owner_id = auth.uid()
  );
$$;

DROP POLICY IF EXISTS org_members_all ON public.organization_members;
DROP POLICY IF EXISTS org_members_select ON public.organization_members;
DROP POLICY IF EXISTS org_members_insert ON public.organization_members;
DROP POLICY IF EXISTS org_members_update ON public.organization_members;
DROP POLICY IF EXISTS org_members_delete ON public.organization_members;

CREATE POLICY org_members_select ON public.organization_members FOR SELECT
  USING (public.user_has_org_access(organization_id));

-- Owner bootstrap row (organization.js / workspace.js) or an admin adding a
-- non-owner member. Only the org owner can grant the owner role.
CREATE POLICY org_members_insert ON public.organization_members FOR INSERT
  WITH CHECK (
    (user_id = auth.uid() AND role = 'owner' AND public.user_owns_org(organization_id))
    OR (public.user_is_org_admin(organization_id) AND role <> 'owner')
  );

CREATE POLICY org_members_update ON public.organization_members FOR UPDATE
  USING (
    public.user_owns_org(organization_id)
    OR (public.user_is_org_admin(organization_id) AND role <> 'owner' AND user_id <> auth.uid())
  )
  WITH CHECK (
    public.user_owns_org(organization_id)
    OR (public.user_is_org_admin(organization_id) AND role <> 'owner' AND user_id <> auth.uid())
  );

CREATE POLICY org_members_delete ON public.organization_members FOR DELETE
  USING (
    (user_id = auth.uid() AND NOT public.user_owns_org(organization_id))
    OR public.user_owns_org(organization_id)
    OR (public.user_is_org_admin(organization_id) AND role <> 'owner')
  );

-- ── 4. Hide stored Meta/Canva tokens from the browser ───────────────────────
-- Edge functions use the service role and keep full access. The app reads
-- only the non-token columns (src/lib/tokenSafeColumns.js).
REVOKE SELECT ON public.social_accounts FROM anon, authenticated;
GRANT SELECT (id, workspace_id, platform, external_id, name, token_expires_at, page_id,
  ig_user_id, created_at, updated_at, profile_picture_url, username, meta_session_id)
  ON public.social_accounts TO authenticated;

REVOKE SELECT ON public.workspace_meta_sessions FROM anon, authenticated;
GRANT SELECT (id, workspace_id, meta_user_id, meta_user_name, token_expires_at, updated_at,
  granted_scopes, connection_status, last_refresh_error, last_checked_at)
  ON public.workspace_meta_sessions TO authenticated;

REVOKE SELECT ON public.canva_connections FROM anon, authenticated;
GRANT SELECT (id, workspace_id, token_expires_at, created_at, updated_at, client_id)
  ON public.canva_connections TO authenticated;

-- Client members (approvers) may see that Canva is connected, but only the
-- agency team can connect, change or remove it.
DROP POLICY IF EXISTS canva_connections_all ON public.canva_connections;
DROP POLICY IF EXISTS canva_connections_select ON public.canva_connections;
DROP POLICY IF EXISTS canva_connections_write ON public.canva_connections;
CREATE POLICY canva_connections_select ON public.canva_connections FOR SELECT
  USING (public.user_has_client_access(client_id));
CREATE POLICY canva_connections_write ON public.canva_connections FOR ALL
  USING (public.user_is_org_team(client_id))
  WITH CHECK (public.user_is_org_team(client_id));

-- ── 5. Canva refresh lock ───────────────────────────────────────────────────
-- Canva refresh tokens are single-use. Two requests refreshing at once makes
-- Canva revoke the whole connection, which is what forced reconnects. Edge
-- functions now claim this lock before refreshing.
ALTER TABLE public.canva_connections
  ADD COLUMN IF NOT EXISTS refresh_locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS last_refresh_error text,
  ADD COLUMN IF NOT EXISTS needs_reconnect boolean NOT NULL DEFAULT false;

GRANT SELECT (last_refresh_error, needs_reconnect) ON public.canva_connections TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_canva_refresh(conn_id uuid, lock_seconds integer DEFAULT 30)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH claimed AS (
    UPDATE public.canva_connections
    SET refresh_locked_until = now() + make_interval(secs => lock_seconds)
    WHERE id = conn_id
      AND (refresh_locked_until IS NULL OR refresh_locked_until < now())
    RETURNING id
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$;

REVOKE ALL ON FUNCTION public.claim_canva_refresh(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_canva_refresh(uuid, integer) TO service_role;
