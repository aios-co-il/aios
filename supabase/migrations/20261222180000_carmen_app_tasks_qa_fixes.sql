-- Carmen app task RPCs (AIO-753): QA fixes for today ordering, Israel day window,
-- and update authorization aligned with tasks UPDATE RLS (never more permissive
-- than the website).

-- True when the user holds an app_role in p_tenant_id (same rules as has_role,
-- but the acting tenant is explicit for Carmen app org context).
CREATE OR REPLACE FUNCTION public.user_has_app_role_in_tenant(
  _user_id uuid,
  _role public.app_role,
  _tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role = _role
      AND (
        (_role = 'super_admin'::public.app_role AND ur.tenant_id IS NULL)
        OR ur.tenant_id = _tenant_id
        OR (
          ur.tenant_id IS NULL
          AND EXISTS (
            SELECT 1
            FROM public.tenant_users tu
            WHERE tu.user_id = _user_id
              AND tu.tenant_id = _tenant_id
              AND tu.role::text = _role::text
          )
        )
      )
  );
$$;

-- Internal helper: callable only from the SECURITY DEFINER task RPCs, never directly by users
-- (it takes an arbitrary user id).
REVOKE ALL ON FUNCTION public.user_has_app_role_in_tenant(uuid, public.app_role, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_app_role_in_tenant(uuid, public.app_role, uuid)
  TO service_role;

-- True when the caller may UPDATE this task row while acting in p_tenant_id
-- (app org), mirroring "Users can update tasks in accessible agencies".
CREATE OR REPLACE FUNCTION public.user_can_update_task_in_tenant(
  t public.tasks,
  p_tenant_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR t.tenant_id IS DISTINCT FROM p_tenant_id THEN
    RETURN false;
  END IF;

  IF public.is_super_admin(uid) THEN
    RETURN true;
  END IF;

  IF NOT public.user_is_tenant_member(p_tenant_id) THEN
    RETURN false;
  END IF;

  RETURN (
    public.user_has_app_role_in_tenant(uid, 'owner'::public.app_role, p_tenant_id)
    OR public.user_has_app_role_in_tenant(uid, 'team_manager'::public.app_role, p_tenant_id)
    OR public.user_has_app_role_in_tenant(uid, 'sales_person'::public.app_role, p_tenant_id)
    OR (
      public.user_has_app_role_in_tenant(uid, 'campaigner'::public.app_role, p_tenant_id)
      AND t.campaigner_id = public.get_user_campaigner_id(uid)
    )
  );
END;
$$;

-- Internal helper for carmen_app_set_task_status (SECURITY DEFINER), not a user entry point.
REVOKE ALL ON FUNCTION public.user_can_update_task_in_tenant(public.tasks, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_can_update_task_in_tenant(public.tasks, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION public.carmen_app_list_tasks(
  p_tenant_id uuid,
  p_filter text DEFAULT 'today',
  p_today date DEFAULT NULL,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  id uuid,
  title text,
  status public.task_status,
  due_date date,
  due_time time without time zone,
  client_name text,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_campaigner_id uuid;
  v_sales_person_id uuid;
  v_tz text := 'Asia/Jerusalem';
  v_today date := COALESCE(p_today, (now() AT TIME ZONE v_tz)::date);
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 200);
  v_done_since timestamptz := ((v_today - 14)::timestamp AT TIME ZONE v_tz);
  v_today_count integer;
  v_overdue_limit integer;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_list_tasks: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_filter IS NULL OR p_filter NOT IN ('today', 'open', 'done') THEN
    RAISE EXCEPTION 'carmen_app_list_tasks: invalid filter %', p_filter
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT p.campaigner_id, p.sales_person_id
  INTO v_campaigner_id, v_sales_person_id
  FROM public.profiles p
  WHERE p.id = v_user;

  IF p_filter = 'today' THEN
    SELECT count(*)::integer
    INTO v_today_count
    FROM public.tasks t
    WHERE t.tenant_id = p_tenant_id
      AND (
        t.created_by = v_user
        OR (v_campaigner_id IS NOT NULL AND t.campaigner_id = v_campaigner_id)
        OR (v_sales_person_id IS NOT NULL AND t.sales_person_id = v_sales_person_id)
      )
      AND t.status <> 'done'::public.task_status
      AND t.due_date = v_today;

    v_overdue_limit := GREATEST(0, v_limit - LEAST(v_today_count, v_limit));

    RETURN QUERY
    SELECT sub.id,
      sub.title,
      sub.status,
      sub.due_date,
      sub.due_time,
      sub.client_name,
      sub.updated_at
    FROM (
      SELECT * FROM (
        SELECT
          t.id,
          t.title,
          t.status,
          t.due_date,
          t.due_time,
          c.name AS client_name,
          t.updated_at,
          0 AS bucket,
          t.due_date AS sort_d,
          t.due_time AS sort_t
        FROM public.tasks t
        LEFT JOIN public.clients c
          ON c.id = t.client_id
          AND c.tenant_id = p_tenant_id
        WHERE t.tenant_id = p_tenant_id
          AND (
            t.created_by = v_user
            OR (v_campaigner_id IS NOT NULL AND t.campaigner_id = v_campaigner_id)
            OR (v_sales_person_id IS NOT NULL AND t.sales_person_id = v_sales_person_id)
          )
          AND t.status <> 'done'::public.task_status
          AND t.due_date = v_today
        ORDER BY t.due_time ASC NULLS LAST
        LIMIT v_limit
      ) today_rows

      UNION ALL

      SELECT * FROM (
        SELECT
          t.id,
          t.title,
          t.status,
          t.due_date,
          t.due_time,
          c.name AS client_name,
          t.updated_at,
          1 AS bucket,
          t.due_date AS sort_d,
          t.due_time AS sort_t
        FROM public.tasks t
        LEFT JOIN public.clients c
          ON c.id = t.client_id
          AND c.tenant_id = p_tenant_id
        WHERE t.tenant_id = p_tenant_id
          AND (
            t.created_by = v_user
            OR (v_campaigner_id IS NOT NULL AND t.campaigner_id = v_campaigner_id)
            OR (v_sales_person_id IS NOT NULL AND t.sales_person_id = v_sales_person_id)
          )
          AND t.status <> 'done'::public.task_status
          AND t.due_date < v_today
        ORDER BY t.due_date ASC, t.due_time ASC NULLS LAST
        LIMIT v_overdue_limit
      ) overdue_rows
    ) sub
    ORDER BY sub.bucket, sub.sort_d ASC, sub.sort_t ASC NULLS LAST;
    RETURN;
  END IF;

  IF p_filter = 'open' THEN
    RETURN QUERY
    SELECT
      t.id,
      t.title,
      t.status,
      t.due_date,
      t.due_time,
      c.name AS client_name,
      t.updated_at
    FROM public.tasks t
    LEFT JOIN public.clients c
      ON c.id = t.client_id
      AND c.tenant_id = p_tenant_id
    WHERE t.tenant_id = p_tenant_id
      AND (
        t.created_by = v_user
        OR (v_campaigner_id IS NOT NULL AND t.campaigner_id = v_campaigner_id)
        OR (v_sales_person_id IS NOT NULL AND t.sales_person_id = v_sales_person_id)
      )
      AND t.status <> 'done'::public.task_status
    ORDER BY t.due_date ASC NULLS LAST, t.due_time ASC NULLS LAST
    LIMIT v_limit;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    t.id,
    t.title,
    t.status,
    t.due_date,
    t.due_time,
    c.name AS client_name,
    t.updated_at
  FROM public.tasks t
  LEFT JOIN public.clients c
    ON c.id = t.client_id
    AND c.tenant_id = p_tenant_id
  WHERE t.tenant_id = p_tenant_id
    AND (
      t.created_by = v_user
      OR (v_campaigner_id IS NOT NULL AND t.campaigner_id = v_campaigner_id)
      OR (v_sales_person_id IS NOT NULL AND t.sales_person_id = v_sales_person_id)
    )
    AND t.status = 'done'::public.task_status
    AND t.updated_at >= v_done_since
  ORDER BY t.updated_at DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_list_tasks(uuid, text, date, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_list_tasks(uuid, text, date, integer)
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.carmen_app_set_task_status(
  p_tenant_id uuid,
  p_task_id uuid,
  p_status public.task_status
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_set_task_status: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('open'::public.task_status, 'done'::public.task_status) THEN
    RAISE EXCEPTION 'carmen_app_set_task_status: status must be open or done'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE public.tasks t
  SET status = p_status,
      updated_at = now()
  WHERE t.id = p_task_id
    AND t.tenant_id = p_tenant_id
    AND public.user_can_update_task_in_tenant(t, p_tenant_id)
  RETURNING t.id INTO v_id;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'carmen_app_set_task_status: task % not found', p_task_id
      USING ERRCODE = 'no_data_found';
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_set_task_status(uuid, uuid, public.task_status)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_set_task_status(uuid, uuid, public.task_status)
  TO authenticated, service_role;