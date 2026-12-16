-- Grants agency campaigners team_manager on the child tenant when assigned to the source client.

CREATE OR REPLACE FUNCTION public.sync_child_tenant_campaigner_access(_source_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_child_tenant uuid;
  v_created_by uuid;
  v_today date := (timezone('utc', now()))::date;
  v_uid uuid;
BEGIN
  SELECT ctp.child_tenant_id, ctp.created_by
  INTO v_child_tenant, v_created_by
  FROM public.client_tenant_provisions AS ctp
  WHERE ctp.source_client_id = _source_client_id;

  IF v_child_tenant IS NULL THEN
    RETURN;
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp_desired_child_campaigners (
    user_id uuid PRIMARY KEY
  ) ON COMMIT DROP;
  TRUNCATE pg_temp_desired_child_campaigners;

  INSERT INTO pg_temp_desired_child_campaigners (user_id)
  SELECT DISTINCT p.id
  FROM public.client_team AS ct
  JOIN public.profiles AS p ON p.campaigner_id = ct.campaigner_id
  WHERE ct.client_id = _source_client_id
    AND p.id IS NOT NULL
    AND (ct.start_date IS NULL OR ct.start_date <= v_today)
    AND (ct.end_date IS NULL OR ct.end_date >= v_today)

  UNION

  SELECT p.id
  FROM public.clients AS c
  JOIN public.profiles AS p ON p.campaigner_id = c.responsible_campaigner_id
  WHERE c.id = _source_client_id
    AND c.responsible_campaigner_id IS NOT NULL
    AND p.id IS NOT NULL;

  FOR v_uid IN SELECT d.user_id FROM pg_temp_desired_child_campaigners AS d
  LOOP
    IF EXISTS (
      SELECT 1
      FROM public.user_roles AS ur
      WHERE ur.tenant_id = v_child_tenant
        AND ur.user_id = v_uid
        AND ur.role = 'owner'::public.app_role
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.tenant_users (tenant_id, user_id, role)
    VALUES (v_child_tenant, v_uid, 'team_manager')
    ON CONFLICT (tenant_id, user_id) DO UPDATE
    SET role = EXCLUDED.role
    WHERE public.tenant_users.role <> 'owner';

    INSERT INTO public.user_roles (user_id, role, tenant_id)
    VALUES (v_uid, 'team_manager'::public.app_role, v_child_tenant)
    ON CONFLICT ON CONSTRAINT user_roles_user_id_role_tenant_unique DO NOTHING;
  END LOOP;

  DELETE FROM public.user_roles AS ur
  WHERE ur.tenant_id = v_child_tenant
    AND ur.role = 'team_manager'::public.app_role
    AND ur.user_id NOT IN (SELECT d.user_id FROM pg_temp_desired_child_campaigners AS d)
    AND ur.user_id NOT IN (
      SELECT ur_owner.user_id
      FROM public.user_roles AS ur_owner
      WHERE ur_owner.tenant_id = v_child_tenant
        AND ur_owner.role = 'owner'::public.app_role
    )
    AND (v_created_by IS NULL OR ur.user_id <> v_created_by);

  DELETE FROM public.tenant_users AS tu
  WHERE tu.tenant_id = v_child_tenant
    AND tu.user_id NOT IN (SELECT d.user_id FROM pg_temp_desired_child_campaigners AS d)
    AND tu.user_id NOT IN (
      SELECT ur_owner.user_id
      FROM public.user_roles AS ur_owner
      WHERE ur_owner.tenant_id = v_child_tenant
        AND ur_owner.role = 'owner'::public.app_role
    )
    AND (v_created_by IS NULL OR tu.user_id <> v_created_by)
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_roles AS ur_left
      WHERE ur_left.tenant_id = v_child_tenant
        AND ur_left.user_id = tu.user_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_child_tenant_campaigner_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_child_tenant_campaigner_access(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.trg_sync_child_tenant_campaigners()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_id uuid;
BEGIN
  v_client_id := COALESCE(NEW.client_id, OLD.client_id);
  PERFORM public.sync_child_tenant_campaigner_access(v_client_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS client_team_sync_child_tenant_campaigners
  ON public.client_team;
CREATE TRIGGER client_team_sync_child_tenant_campaigners
  AFTER INSERT OR UPDATE OR DELETE ON public.client_team
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_child_tenant_campaigners();

CREATE OR REPLACE FUNCTION public.trg_sync_child_tenant_campaigners_from_client()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND NEW.responsible_campaigner_id IS NOT DISTINCT FROM OLD.responsible_campaigner_id THEN
    RETURN NEW;
  END IF;
  PERFORM public.sync_child_tenant_campaigner_access(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clients_responsible_campaigner_sync_child_tenant
  ON public.clients;
CREATE TRIGGER clients_responsible_campaigner_sync_child_tenant
  AFTER UPDATE OF responsible_campaigner_id ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_child_tenant_campaigners_from_client();