-- Carmen Android app tasks tab: read and update the caller's tasks in the
-- app's organization (aios#1955 / AIO-753).
--
-- The Android app keeps its own organization independent of the website's
-- active organization (user_active_tenant). Direct reads and updates on
-- public.tasks go through RLS that follows user_active_tenant, so when the
-- app's organization differs from the website's, the tasks tab reads empty
-- and marking a task done fails.
--
-- Each operation gets a SECURITY DEFINER function that checks membership in
-- p_tenant_id via public.user_is_tenant_member(p_tenant_id) and restricts
-- rows to tasks owned by the caller (created_by, campaigner_id, or
-- sales_person_id). Existing RLS policies on public.tasks stay untouched.
--
-- Triggers fired: existing BEFORE/AFTER UPDATE triggers on public.tasks
-- (such as trg_notify_task_notification_worker) fire on status updates, as
-- direct writes fired them before. No existing row changes.

-- Lists the caller's own tasks in p_tenant_id for the Android tasks tab
-- ('today', 'open', or 'done'), checking membership in p_tenant_id.
CREATE OR REPLACE FUNCTION public.carmen_app_list_tasks(
  p_tenant_id uuid,
  p_filter text DEFAULT 'today',
  p_today date DEFAULT CURRENT_DATE,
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
  v_today date := COALESCE(p_today, CURRENT_DATE);
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 200);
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
      AND t.due_date <= v_today
    ORDER BY t.due_date ASC, t.due_time ASC NULLS LAST
    LIMIT v_limit;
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
    AND t.updated_at >= (v_today - 14)::timestamptz
  ORDER BY t.updated_at DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_list_tasks(uuid, text, date, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_list_tasks(uuid, text, date, integer)
  TO authenticated;

-- Marks one of the caller's own tasks in p_tenant_id as open or done after
-- checking membership in p_tenant_id, and returns the updated task id.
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
  v_campaigner_id uuid;
  v_sales_person_id uuid;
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

  SELECT p.campaigner_id, p.sales_person_id
  INTO v_campaigner_id, v_sales_person_id
  FROM public.profiles p
  WHERE p.id = v_user;

  UPDATE public.tasks
  SET status = p_status,
      updated_at = now()
  WHERE id = p_task_id
    AND tenant_id = p_tenant_id
    AND (
      created_by = v_user
      OR (v_campaigner_id IS NOT NULL AND campaigner_id = v_campaigner_id)
      OR (v_sales_person_id IS NOT NULL AND sales_person_id = v_sales_person_id)
    )
  RETURNING id INTO v_id;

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
  TO authenticated;
