-- WhatsApp gateway line assignments: a line (tenant_integrations, integration_type 'manus_wa')
-- can be assigned to its whole organization, an agency, one or more campaigners, a client's
-- team (the campaigners on client_team) or a client, each with a level: view, operate or admin.
-- public.wa_line_access_level is the one answer to "what may this user do on this line";
-- AIOS RLS, Carmen and the gateway read it. Sharing a line with another organization stays
-- on integration_tenant_access and is not changed here.

DO $$ BEGIN
  CREATE TYPE public.wa_line_assignment_scope AS ENUM ('tenant', 'agency', 'campaigner', 'client_team', 'client');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Ordered from least to most, so max() returns the strongest level a user holds.
DO $$ BEGIN
  CREATE TYPE public.wa_line_access_level AS ENUM ('view', 'operate', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.wa_line_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES public.tenant_integrations(id) ON DELETE CASCADE,
  scope_type public.wa_line_assignment_scope NOT NULL,
  -- tenants.id, agencies.id, campaigners.id or clients.id (client_team and client), per scope_type.
  scope_id uuid NOT NULL,
  access_level public.wa_line_access_level NOT NULL DEFAULT 'operate',
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, integration_id, scope_type, scope_id)
);

CREATE INDEX IF NOT EXISTS wa_line_assignments_integration_idx
  ON public.wa_line_assignments (integration_id);

CREATE INDEX IF NOT EXISTS wa_line_assignments_scope_idx
  ON public.wa_line_assignments (tenant_id, scope_type, scope_id);

-- Takes tenant_id from the line itself and refuses a line that is not a gateway line or a
-- scope that belongs to another organization.
CREATE OR REPLACE FUNCTION public.wa_line_assignments_validate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_line_tenant uuid;
  v_scope_tenant uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.integration_id IS DISTINCT FROM OLD.integration_id THEN
    RAISE EXCEPTION 'wa_line_assignments: an assignment cannot move to another line'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT ti.tenant_id INTO v_line_tenant
  FROM public.tenant_integrations ti
  WHERE ti.id = NEW.integration_id
    AND ti.integration_type = 'manus_wa';

  IF v_line_tenant IS NULL THEN
    RAISE EXCEPTION 'wa_line_assignments: % is not a WhatsApp gateway line', NEW.integration_id
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.tenant_id := v_line_tenant;

  -- Admin on a line comes only from running the organization or owning the line. An assignment
  -- is reached through rosters (client_team, campaigner_agencies) that ordinary members edit, so
  -- it never carries the right to grant access.
  IF NEW.access_level = 'admin' THEN
    RAISE EXCEPTION 'wa_line_assignments: an assignment grants view or operate, not admin'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.scope_type = 'tenant' THEN
    v_scope_tenant := NEW.scope_id;
  ELSIF NEW.scope_type = 'agency' THEN
    SELECT a.tenant_id INTO v_scope_tenant FROM public.agencies a WHERE a.id = NEW.scope_id;
  ELSIF NEW.scope_type = 'campaigner' THEN
    SELECT c.tenant_id INTO v_scope_tenant FROM public.campaigners c WHERE c.id = NEW.scope_id;
  ELSE
    SELECT c.tenant_id INTO v_scope_tenant FROM public.clients c WHERE c.id = NEW.scope_id;
  END IF;

  IF v_scope_tenant IS DISTINCT FROM v_line_tenant THEN
    RAISE EXCEPTION 'wa_line_assignments: % % is not in the line''s organization', NEW.scope_type, NEW.scope_id
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_line_assignments_validate() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS wa_line_assignments_validate ON public.wa_line_assignments;
CREATE TRIGGER wa_line_assignments_validate
  BEFORE INSERT OR UPDATE ON public.wa_line_assignments
  FOR EACH ROW EXECUTE FUNCTION public.wa_line_assignments_validate();

-- The strongest level a user holds on a gateway line, or NULL for none. Only members of the
-- line's organization get a level from an assignment; super admins, the line's owner while still a
-- member, and the organization's owners/admins get admin. The line's existing sharing (visibility 'org' and
-- integration_user_permissions) counts as operate, so nobody loses access they have today.
CREATE OR REPLACE FUNCTION public.wa_line_access_level(_integration_id uuid, _user_id uuid)
RETURNS public.wa_line_access_level
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH line AS (
    SELECT ti.id, ti.tenant_id, ti.user_id, ti.connection_visibility
    FROM public.tenant_integrations ti
    WHERE ti.id = _integration_id
      AND ti.integration_type = 'manus_wa'
  ),
  membership AS (
    SELECT tu.role
    FROM public.tenant_users tu
    JOIN line l ON l.tenant_id = tu.tenant_id
    WHERE tu.user_id = _user_id
  ),
  me AS (
    SELECT public.get_user_campaigner_id(_user_id) AS campaigner_id
  ),
  levels AS (
    SELECT 'admin'::public.wa_line_access_level AS level
    FROM line l
    WHERE public.is_super_admin(_user_id)
      OR (l.user_id = _user_id AND EXISTS (SELECT 1 FROM membership))
      OR EXISTS (SELECT 1 FROM membership m WHERE m.role IN ('owner', 'admin', 'agency_owner'))

    UNION ALL
    SELECT 'operate'::public.wa_line_access_level
    FROM line l
    WHERE EXISTS (SELECT 1 FROM membership)
      AND (
        l.connection_visibility = 'org'
        OR EXISTS (
          SELECT 1
          FROM public.integration_user_permissions iup
          WHERE iup.integration_id = l.id
            AND iup.user_id = _user_id
        )
      )

    UNION ALL
    SELECT a.access_level
    FROM public.wa_line_assignments a
    JOIN line l ON l.id = a.integration_id AND l.tenant_id = a.tenant_id
    CROSS JOIN me
    WHERE EXISTS (SELECT 1 FROM membership)
      AND (
        (a.scope_type = 'tenant' AND a.scope_id = l.tenant_id)
        OR (
          a.scope_type = 'agency'
          AND (
            public.user_manages_agency(_user_id, a.scope_id)
            OR EXISTS (
              SELECT 1
              FROM public.campaigner_agencies ca
              WHERE ca.agency_id = a.scope_id
                AND ca.campaigner_id = me.campaigner_id
            )
          )
        )
        OR (a.scope_type = 'campaigner' AND a.scope_id = me.campaigner_id)
        OR (
          a.scope_type = 'client_team'
          AND EXISTS (
            SELECT 1
            FROM public.client_team ct
            WHERE ct.client_id = a.scope_id
              AND ct.campaigner_id = me.campaigner_id
              AND (ct.end_date IS NULL OR ct.end_date >= current_date)
          )
        )
        OR (a.scope_type = 'client' AND public.user_can_access_client(_user_id, a.scope_id))
      )
  )
  SELECT max(level) FROM levels;
$$;

REVOKE ALL ON FUNCTION public.wa_line_access_level(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_line_access_level(uuid, uuid) TO service_role;

-- The signed-in user's own level on a line; the form RLS and the app use.
CREATE OR REPLACE FUNCTION public.wa_line_my_access_level(_integration_id uuid)
RETURNS public.wa_line_access_level
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.wa_line_access_level(_integration_id, auth.uid());
$$;

REVOKE ALL ON FUNCTION public.wa_line_my_access_level(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_line_my_access_level(uuid) TO authenticated, service_role;

ALTER TABLE public.wa_line_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wa_line_assignments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wa_line_assignments TO authenticated;
GRANT ALL ON public.wa_line_assignments TO service_role;

-- Anyone with a level on the line sees who else it is assigned to.
DROP POLICY IF EXISTS "Line users see its assignments" ON public.wa_line_assignments;
CREATE POLICY "Line users see its assignments"
  ON public.wa_line_assignments
  FOR SELECT
  TO authenticated
  USING (public.wa_line_my_access_level(integration_id) IS NOT NULL);

-- Only a line admin adds an assignment.
DROP POLICY IF EXISTS "Line admins add assignments" ON public.wa_line_assignments;
CREATE POLICY "Line admins add assignments"
  ON public.wa_line_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (public.wa_line_my_access_level(integration_id) = 'admin');

-- Only a line admin changes an assignment's level or scope.
DROP POLICY IF EXISTS "Line admins change assignments" ON public.wa_line_assignments;
CREATE POLICY "Line admins change assignments"
  ON public.wa_line_assignments
  FOR UPDATE
  TO authenticated
  USING (public.wa_line_my_access_level(integration_id) = 'admin')
  WITH CHECK (public.wa_line_my_access_level(integration_id) = 'admin');

-- Only a line admin removes an assignment.
DROP POLICY IF EXISTS "Line admins remove assignments" ON public.wa_line_assignments;
CREATE POLICY "Line admins remove assignments"
  ON public.wa_line_assignments
  FOR DELETE
  TO authenticated
  USING (public.wa_line_my_access_level(integration_id) = 'admin');

-- Gateway side. An AIOS line is bound to a gateway instance only when the gateway files the instance
-- under the line's organization and the line holds the instance's own API key; naming an instance id
-- in settings, which members can edit, proves nothing.

-- Each gateway instance of the organization the signed-in gateway session belongs to, with the
-- user's level on it; instances the user has no level on are left out.
CREATE OR REPLACE FUNCTION public.wa_gateway_instance_levels(_tenant_id uuid, _auth_user_id uuid)
RETURNS TABLE (instance_id text, access_level public.wa_line_access_level)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT lines.instance_id, max(lines.level)
  FROM (
    SELECT i.id AS instance_id,
           public.wa_line_access_level(ti.id, _auth_user_id) AS level
    FROM public.tenant_integrations ti
    JOIN wa_gateway.instances i
      ON i.id = ti.settings->>'instance_id'
     AND i.tenant_id = ti.tenant_id
     AND i."apiKey" = ti.api_key
    WHERE ti.tenant_id = _tenant_id
      AND ti.integration_type = 'manus_wa'
  ) lines
  WHERE lines.level IS NOT NULL
  GROUP BY lines.instance_id;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_instance_levels(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_instance_levels(uuid, uuid) TO service_role;

-- Whether the user runs the organization in the gateway: a super admin, or an owner/admin of a
-- tenant they belong to. They see every instance of that organization, linked to a line or not.
CREATE OR REPLACE FUNCTION public.wa_gateway_is_tenant_admin(_tenant_id uuid, _auth_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_super_admin(_auth_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.tenant_users tu
      WHERE tu.tenant_id = _tenant_id
        AND tu.user_id = _auth_user_id
        AND tu.role IN ('owner', 'admin', 'agency_owner')
    );
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_is_tenant_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_is_tenant_admin(uuid, uuid) TO service_role;

-- Backfill: a gateway instance with no organization takes the organization of the AIOS line that
-- holds its API key (the key only the gateway issues, so the line was really attached to it).
-- Instances no such line holds, or that lines of two organizations hold, keep tenant_id NULL and
-- stay hidden from tenant-scoped gateway sessions until aios#2473 attaches them.
UPDATE wa_gateway.instances i
SET tenant_id = keyed.tenant_id
FROM (
  SELECT k.id AS instance_id, min(ti.tenant_id::text)::uuid AS tenant_id
  FROM wa_gateway.instances k
  JOIN public.tenant_integrations ti
    ON ti.integration_type = 'manus_wa'
   AND ti.settings->>'instance_id' = k.id
   AND ti.api_key = k."apiKey"
  WHERE k.tenant_id IS NULL
  GROUP BY k.id
  HAVING count(DISTINCT ti.tenant_id) = 1
) keyed
WHERE keyed.instance_id = i.id
  AND i.tenant_id IS NULL;

-- A line assigned to a campaigner (directly, through an agency or a client's team) reaches the
-- account whose profile links to that campaigner, so the link is set only by those who run the
-- campaigner's organization, never by the account itself. Server code (service role, sign-up)
-- sets it as before; removing a link is always allowed.
CREATE OR REPLACE FUNCTION public.profiles_guard_campaigner_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.campaigner_id IS NOT DISTINCT FROM OLD.campaigner_id THEN
    RETURN NEW;
  END IF;

  IF NEW.campaigner_id IS NULL
    OR coalesce(auth.jwt() ->> 'role', auth.role(), '') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.campaigners c
      JOIN public.tenant_users tu ON tu.tenant_id = c.tenant_id
      WHERE c.id = NEW.campaigner_id
        AND tu.user_id = auth.uid()
        AND tu.role IN ('owner', 'admin', 'agency_owner', 'team_manager')
    )
    -- Same owners the profiles update policy lets edit other accounts (user_roles owner).
    OR EXISTS (
      SELECT 1
      FROM public.campaigners c
      JOIN public.user_roles ur ON ur.tenant_id = c.tenant_id
      WHERE c.id = NEW.campaigner_id
        AND ur.user_id = auth.uid()
        AND ur.role = 'owner'
    ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'profiles: only an organization owner or manager links an account to a campaigner'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.profiles_guard_campaigner_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_guard_campaigner_link ON public.profiles;
CREATE TRIGGER profiles_guard_campaigner_link
  BEFORE INSERT OR UPDATE OF campaigner_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard_campaigner_link();

-- One active AIOS line per gateway instance: the webhook routes an instance's events to the newest
-- active line naming it, so a second line naming the same instance (with its own webhook secret)
-- would take its events over. Checked only when a row's instance, type or activity changes, so
-- existing rows keep updating as before.
CREATE OR REPLACE FUNCTION public.tenant_integrations_unique_wa_instance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _instance text := NEW.settings ->> 'instance_id';
BEGIN
  IF NEW.integration_type <> 'manus_wa' OR NOT coalesce(NEW.is_active, false)
    OR coalesce(_instance, '') = '' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
    AND OLD.integration_type = NEW.integration_type
    AND coalesce(OLD.is_active, false)
    AND (OLD.settings ->> 'instance_id') IS NOT DISTINCT FROM _instance THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('tenant_integrations.manus_wa:' || _instance));

  IF EXISTS (
    SELECT 1
    FROM public.tenant_integrations ti
    WHERE ti.integration_type = 'manus_wa'
      AND ti.is_active
      AND ti.settings ->> 'instance_id' = _instance
      AND ti.id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'tenant_integrations: another active WhatsApp line already uses this gateway instance'
      USING ERRCODE = 'unique_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.tenant_integrations_unique_wa_instance() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tenant_integrations_unique_wa_instance ON public.tenant_integrations;
CREATE TRIGGER tenant_integrations_unique_wa_instance
  BEFORE INSERT OR UPDATE OF settings, integration_type, is_active ON public.tenant_integrations
  FOR EACH ROW EXECUTE FUNCTION public.tenant_integrations_unique_wa_instance();
