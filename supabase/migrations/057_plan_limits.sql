-- How many clients and team members each plan covers. Only adding is checked, so
-- a workspace that is already over a limit keeps everything it has.
-- Keep the numbers in step with src/lib/plans.js.

CREATE OR REPLACE FUNCTION public.plan_limit(p_org uuid, p_what text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    -- Workspaces run by socialHyve itself have no limit.
    WHEN EXISTS (SELECT 1 FROM platform_admins pa WHERE pa.user_id = o.owner_id) THEN NULL
    WHEN o.plan = 'pro' AND o.subscription_status IN ('active', 'trialing')
      THEN CASE p_what WHEN 'clients' THEN 10 ELSE 5 END
    ELSE CASE p_what WHEN 'clients' THEN 3 ELSE 1 END
  END
  FROM organizations o
  WHERE o.id = p_org;
$$;

REVOKE ALL ON FUNCTION public.plan_limit(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_plan_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clients boolean := TG_TABLE_NAME = 'clients';
  v_limit integer;
  v_count integer;
BEGIN
  -- One at a time per workspace, so two adds at once cannot both squeeze in.
  PERFORM 1 FROM organizations WHERE id = NEW.organization_id FOR UPDATE;
  v_limit := plan_limit(NEW.organization_id, CASE WHEN v_clients THEN 'clients' ELSE 'team' END);
  IF v_limit IS NULL THEN
    RETURN NEW;
  END IF;

  IF v_clients THEN
    SELECT count(*) INTO v_count FROM clients WHERE organization_id = NEW.organization_id;
  ELSE
    -- The owner always fits, and changing somebody's role is not adding them.
    -- (Nested, because invites have no user_id to look at.)
    IF TG_TABLE_NAME = 'organization_members' THEN
      IF NEW.role = 'owner' OR EXISTS (
        SELECT 1 FROM organization_members WHERE organization_id = NEW.organization_id AND user_id = NEW.user_id
      ) THEN
        RETURN NEW;
      END IF;
    END IF;
    SELECT count(*) INTO v_count FROM organization_members WHERE organization_id = NEW.organization_id;
    IF TG_TABLE_NAME = 'organization_invites' THEN
      v_count := v_count + (
        SELECT count(*) FROM organization_invites
        WHERE organization_id = NEW.organization_id AND expires_at > now()
      );
    END IF;
  END IF;

  IF v_count >= v_limit THEN
    RAISE EXCEPTION '%', CASE
      WHEN v_clients THEN format('Your plan covers %s clients. Move up a plan in Settings, Billing to add more.', v_limit)
      WHEN v_limit = 1 THEN 'Your plan covers one person. Move up a plan in Settings, Billing to add your team.'
      ELSE format('Your plan covers %s team members, open invites included.', v_limit)
    END USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_plan_limit ON public.clients;
CREATE TRIGGER check_plan_limit BEFORE INSERT ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.check_plan_limit();

DROP TRIGGER IF EXISTS check_plan_limit ON public.organization_members;
CREATE TRIGGER check_plan_limit BEFORE INSERT ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.check_plan_limit();

DROP TRIGGER IF EXISTS check_plan_limit ON public.organization_invites;
CREATE TRIGGER check_plan_limit BEFORE INSERT ON public.organization_invites
  FOR EACH ROW EXECUTE FUNCTION public.check_plan_limit();

-- The app shows "cancelled, open until" when somebody cancels before the month ends.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS subscription_ends_at timestamptz;
