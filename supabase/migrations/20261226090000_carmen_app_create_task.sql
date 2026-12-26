-- Carmen app: add a task by hand, linked to a client and optionally to a campaigner.
-- The app acts in its own organization (p_tenant_id), so these functions repeat the
-- tasks INSERT policy ("Users can create tasks in accessible agencies") for that
-- organization instead of the website's active one. Never more permissive than it.

-- The active campaigners of p_tenant_id, for the task's "assign to" picker. Members of
-- the organization see its campaigners on the website (campaigners SELECT policy).
CREATE OR REPLACE FUNCTION public.carmen_app_task_campaigners(
  p_tenant_id uuid,
  p_search text DEFAULT NULL
)
RETURNS TABLE (id uuid, name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_search text := lower(btrim(COALESCE(p_search, '')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_task_campaigners: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN QUERY
  SELECT c.id, c.full_name
  FROM public.campaigners c
  WHERE c.tenant_id = p_tenant_id
    AND COALESCE(c.active, true)
    AND (v_search = '' OR strpos(lower(c.full_name), v_search) > 0)
  ORDER BY c.full_name
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_task_campaigners(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_task_campaigners(uuid, text)
  TO authenticated;

-- Creates an open task in p_tenant_id for a client the caller may see there, assigned to
-- p_campaigner_id (a campaigner of the same organization) or, for a campaigner who picks
-- nobody, to the caller. Returns the new task's id.
CREATE OR REPLACE FUNCTION public.carmen_app_create_task(
  p_tenant_id uuid,
  p_title text,
  p_client_id uuid,
  p_campaigner_id uuid DEFAULT NULL,
  p_due_date date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_title text := btrim(COALESCE(p_title, ''));
  v_agency_id uuid;
  v_campaigner_id uuid := p_campaigner_id;
  v_task_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_create_task: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT public.is_super_admin(v_user) AND NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = v_user
      AND ur.tenant_id = p_tenant_id
      AND ur.role IN ('owner'::public.app_role, 'team_manager'::public.app_role, 'campaigner'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'carmen_app_create_task: role may not create tasks in tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_title = '' OR length(v_title) > 500 THEN
    RAISE EXCEPTION 'carmen_app_create_task: title must have 1-500 characters'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT t.agency_id
  INTO v_agency_id
  FROM public.carmen_app_visible_targets(p_tenant_id, 'client', ARRAY[p_client_id]) t
  WHERE t.id = p_client_id;

  IF p_client_id IS NULL OR v_agency_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.agencies a WHERE a.id = v_agency_id AND a.tenant_id = p_tenant_id
    UNION ALL
    SELECT 1 FROM public.agency_tenant_access ata
    WHERE ata.agency_id = v_agency_id AND ata.accessing_tenant_id = p_tenant_id
  ) THEN
    RAISE EXCEPTION 'carmen_app_create_task: client not available in tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_campaigner_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.campaigners c
    WHERE c.id = v_campaigner_id AND c.tenant_id = p_tenant_id
  ) THEN
    RAISE EXCEPTION 'carmen_app_create_task: campaigner not in tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_campaigner_id IS NULL
    AND public.user_has_app_role_in_tenant(v_user, 'campaigner'::public.app_role, p_tenant_id) THEN
    v_campaigner_id := public.get_user_campaigner_id(v_user);
  END IF;

  INSERT INTO public.tasks (title, tenant_id, agency_id, client_id, campaigner_id, due_date, status, created_by)
  VALUES (v_title, p_tenant_id, v_agency_id, p_client_id, v_campaigner_id, p_due_date, 'open'::public.task_status, v_user)
  RETURNING id INTO v_task_id;

  RETURN v_task_id;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_create_task(uuid, text, uuid, uuid, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_create_task(uuid, text, uuid, uuid, date)
  TO authenticated;
