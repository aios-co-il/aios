-- Carmen Android app tasks tab (20261216210000 + 20261222180000):
-- owner/campaigner in the app org list and toggle per tasks UPDATE RLS; today
-- rows survive 200+ overdue; done window uses Asia/Jerusalem; restricted
-- client viewers cannot update; cross-tenant and anon denied. Rolls back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_peer uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_viewer uuid := gen_random_uuid();
  v_site uuid;
  v_app uuid;
  v_site_agency uuid;
  v_app_agency uuid;
  v_app_client uuid;
  v_my_today_task uuid;
  v_my_future_task uuid;
  v_my_done_task uuid;
  v_peer_task uuid;
  v_site_task uuid;
  v_cp_member uuid;
  v_cp_peer uuid;
  v_cp_viewer uuid;
  v_done_in_window uuid;
  v_done_before_window uuid;
  v_rows integer;
  v_i integer;
  v_ref date := DATE '2026-12-17';
  v_tz text := 'Asia/Jerusalem';
  v_window_start timestamptz := ((v_ref - 14)::timestamp AT TIME ZONE v_tz);
  v_updated uuid;
  v_status public.task_status;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-app-tasks-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_peer, v_outsider, v_viewer]) AS u;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site org', 'qa-at-site-' || v_tag) RETURNING id INTO v_site;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK app org', 'qa-at-app-' || v_tag) RETURNING id INTO v_app;

  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_site, 'QA site agency') RETURNING id INTO v_site_agency;
  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_app, 'QA app agency') RETURNING id INTO v_app_agency;

  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_app, v_app_agency, 'QA App Client') RETURNING id INTO v_app_client;

  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA member camp', v_app) RETURNING id INTO v_cp_member;
  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA peer camp', v_app) RETURNING id INTO v_cp_peer;
  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA viewer camp', v_app) RETURNING id INTO v_cp_viewer;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_site, v_member, 'member'),
    (v_app, v_member, 'member'),
    (v_app, v_peer, 'member'),
    (v_app, v_viewer, 'member'),
    (v_site, v_outsider, 'member');

  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_member, 'owner', v_app),
    (v_peer, 'campaigner', v_app),
    (v_viewer, 'campaigner', v_app);

  UPDATE public.profiles SET campaigner_id = v_cp_member WHERE id = v_member;
  UPDATE public.profiles SET campaigner_id = v_cp_peer WHERE id = v_peer;
  UPDATE public.profiles SET campaigner_id = v_cp_viewer WHERE id = v_viewer;

  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_member, v_site),
    (v_peer, v_app),
    (v_outsider, v_site);

  INSERT INTO public.tasks (tenant_id, agency_id, client_id, created_by, title, status, due_date)
  VALUES (v_app, v_app_agency, v_app_client, v_member, 'QA today task', 'open', CURRENT_DATE)
  RETURNING id INTO v_my_today_task;

  INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date)
  VALUES (v_app, v_app_agency, v_member, 'QA future task', 'open', CURRENT_DATE + 5)
  RETURNING id INTO v_my_future_task;

  INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date)
  VALUES (v_app, v_app_agency, v_member, 'QA done task', 'done', CURRENT_DATE)
  RETURNING id INTO v_my_done_task;

  INSERT INTO public.tasks (tenant_id, agency_id, client_id, created_by, campaigner_id, title, status, due_date)
  VALUES (v_app, v_app_agency, v_app_client, v_peer, v_cp_peer, 'QA peer task', 'open', CURRENT_DATE)
  RETURNING id INTO v_peer_task;

  INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date)
  VALUES (v_site, v_site_agency, v_member, 'QA site task', 'open', CURRENT_DATE)
  RETURNING id INTO v_site_task;

  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;

  -- Precondition (the old path): direct SELECT on tasks in the app's org
  -- returns 0 rows while user_active_tenant points at v_site.
  SELECT count(*) INTO v_rows FROM public.tasks WHERE tenant_id = v_app;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'precondition: direct select outside active tenant should return 0 rows, got %', v_rows;
  END IF;

  -- Today filter returns only the member's due-today open task in v_app with client_name.
  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'today', CURRENT_DATE)
  WHERE id = v_my_today_task AND client_name = 'QA App Client';
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: today filter must return own task with client name';
  END IF;

  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'today', CURRENT_DATE);
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: today filter must exclude future, done, peer and site tasks, got %', v_rows;
  END IF;

  -- Open filter returns both open tasks of the member in v_app.
  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'open', CURRENT_DATE);
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'member: open filter must return 2 own open tasks, got %', v_rows;
  END IF;

  -- Done filter returns the member's done task in v_app.
  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'done', CURRENT_DATE)
  WHERE id = v_my_done_task;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: done filter must return own recently done task';
  END IF;

  -- Invalid filter is refused.
  BEGIN
    PERFORM * FROM public.carmen_app_list_tasks(v_app, 'all', CURRENT_DATE);
    RAISE EXCEPTION 'member: invalid filter must be refused';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;

  -- Toggling status on own task in v_app succeeds (done, then back to open).
  v_updated := public.carmen_app_set_task_status(v_app, v_my_today_task, 'done');
  IF v_updated IS DISTINCT FROM v_my_today_task THEN
    RAISE EXCEPTION 'member: marking own task done must return its id';
  END IF;

  v_updated := public.carmen_app_set_task_status(v_app, v_my_today_task, 'open');
  IF v_updated IS DISTINCT FROM v_my_today_task THEN
    RAISE EXCEPTION 'member: reopening own task must return its id';
  END IF;

  -- Updating under the wrong tenant or a colleague's task is refused.
  BEGIN
    PERFORM public.carmen_app_set_task_status(v_site, v_my_today_task, 'done');
    RAISE EXCEPTION 'member: updating under another tenant must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;

  v_updated := public.carmen_app_set_task_status(v_app, v_peer_task, 'done');
  IF v_updated IS DISTINCT FROM v_peer_task THEN
    RAISE EXCEPTION 'owner: updating colleague task in app org must return its id';
  END IF;
  v_updated := public.carmen_app_set_task_status(v_app, v_peer_task, 'open');
  IF v_updated IS DISTINCT FROM v_peer_task THEN
    RAISE EXCEPTION 'owner: reopening colleague task must return its id';
  END IF;

  BEGIN
    PERFORM public.carmen_app_set_task_status(v_app, v_my_today_task, 'in_progress');
    RAISE EXCEPTION 'member: status other than open/done must be refused';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  RESET ROLE;

  -- Verify peer task was not modified.
  SELECT status INTO v_status FROM public.tasks WHERE id = v_peer_task;
  IF v_status <> 'open' THEN
    RAISE EXCEPTION 'peer task must remain open, got %', v_status;
  END IF;

  -- Unassigned campaigner in the app org cannot toggle a colleague's assigned task.
  PERFORM pg_temp.qa_sign_in(v_viewer);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.carmen_app_set_task_status(v_app, v_peer_task, 'done');
    RAISE EXCEPTION 'viewer: updating colleague task must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
  RESET ROLE;

  -- A member of two orgs acting in the app org cannot touch a task of the other org.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.carmen_app_set_task_status(v_app, v_site_task, 'done');
    RAISE EXCEPTION 'member: updating another org task through the app org must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
  RESET ROLE;
  SELECT status INTO v_status FROM public.tasks WHERE id = v_site_task;
  IF v_status <> 'open' THEN
    RAISE EXCEPTION 'other org task must remain open, got %', v_status;
  END IF;

  -- Today filter keeps due-today rows when 200+ overdue exist for the same owner.
  FOR v_i IN 1..201 LOOP
    INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date)
    VALUES (
      v_app,
      v_app_agency,
      v_member,
      'QA overdue ' || v_i,
      'open',
      CURRENT_DATE - (200 + v_i)
    );
  END LOOP;

  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'today', CURRENT_DATE)
  WHERE id = v_my_today_task;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: today task must appear with 200+ overdue rows';
  END IF;
  RESET ROLE;

  -- Done window uses Asia/Jerusalem start-of-day, not UTC cast of p_today.
  INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date, updated_at)
  VALUES (v_app, v_app_agency, v_member, 'QA done in window', 'done', v_ref, v_window_start)
  RETURNING id INTO v_done_in_window;

  INSERT INTO public.tasks (tenant_id, agency_id, created_by, title, status, due_date, updated_at)
  VALUES (
    v_app,
    v_app_agency,
    v_member,
    'QA done before window',
    'done',
    v_ref,
    v_window_start - interval '1 second'
  )
  RETURNING id INTO v_done_before_window;

  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'done', v_ref)
  WHERE id = v_done_in_window;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: done filter must include task at IL window start';
  END IF;

  SELECT count(*) INTO v_rows
  FROM public.carmen_app_list_tasks(v_app, 'done', v_ref)
  WHERE id = v_done_before_window;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: done filter must exclude task before IL window start';
  END IF;

  -- Assigned campaigner may toggle own task.
  PERFORM pg_temp.qa_sign_in(v_peer);
  v_updated := public.carmen_app_set_task_status(v_app, v_peer_task, 'done');
  IF v_updated IS DISTINCT FROM v_peer_task THEN
    RAISE EXCEPTION 'campaigner: marking assigned task done must return its id';
  END IF;
  RESET ROLE;

  -- Outsider cannot list or update tasks in v_app.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.carmen_app_list_tasks(v_app, 'today', CURRENT_DATE);
    RAISE EXCEPTION 'outsider: listing foreign tenant tasks must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.carmen_app_set_task_status(v_app, v_my_today_task, 'done');
    RAISE EXCEPTION 'outsider: updating foreign tenant task must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Anon may call neither function.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM * FROM public.carmen_app_list_tasks(v_app, 'today', CURRENT_DATE);
    RAISE EXCEPTION 'anon: listing tasks must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.carmen_app_set_task_status(v_app, v_my_today_task, 'done');
    RAISE EXCEPTION 'anon: updating task status must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  RAISE NOTICE 'carmen_app_tasks: all checks passed';
END
$test$;

ROLLBACK;
