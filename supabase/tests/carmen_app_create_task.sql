-- Carmen Android app: add a task by hand (20261226090000). An owner creates a task for a
-- client of the app's organization, assigned to its campaigner; a campaigner creates one
-- for an assigned client and gets it by default; no role, another org's client or
-- campaigner, an unassigned client, an empty title and anon are refused. Rolls back.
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
  v_owner uuid := gen_random_uuid();
  v_camp_user uuid := gen_random_uuid();
  v_viewer uuid := gen_random_uuid();
  v_app uuid;
  v_other uuid;
  v_app_agency uuid;
  v_other_agency uuid;
  v_client uuid;
  v_unassigned_client uuid;
  v_other_client uuid;
  v_cp uuid;
  v_cp_peer uuid;
  v_other_cp uuid;
  v_task uuid;
  v_row public.tasks;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-app-create-task-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_camp_user, v_viewer]) AS u;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK app org', 'qa-ct-app-' || v_tag) RETURNING id INTO v_app;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other org', 'qa-ct-other-' || v_tag) RETURNING id INTO v_other;

  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_app, 'QA app agency') RETURNING id INTO v_app_agency;
  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_other, 'QA other agency') RETURNING id INTO v_other_agency;

  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_app, v_app_agency, 'QA Task Client') RETURNING id INTO v_client;
  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_app, v_app_agency, 'QA Unassigned Client') RETURNING id INTO v_unassigned_client;
  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_other, v_other_agency, 'QA Other Client') RETURNING id INTO v_other_client;

  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA camp', v_app) RETURNING id INTO v_cp;
  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA peer camp', v_app) RETURNING id INTO v_cp_peer;
  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA other camp', v_other) RETURNING id INTO v_other_cp;

  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client, v_cp);

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_app, v_owner, 'member'),
    (v_app, v_camp_user, 'member'),
    (v_app, v_viewer, 'member');

  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_app),
    (v_camp_user, 'campaigner', v_app);

  UPDATE public.profiles SET campaigner_id = v_cp WHERE id = v_camp_user;

  -- Owner: lists the app org's campaigners only, creates a task assigned to one of them.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_rows FROM public.carmen_app_task_campaigners(v_app, NULL);
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'owner: campaigner list must hold the 2 app campaigners, got %', v_rows;
  END IF;
  SELECT count(*) INTO v_rows FROM public.carmen_app_task_campaigners(v_app, 'peer');
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'owner: campaigner search must narrow by name, got %', v_rows;
  END IF;

  v_task := public.carmen_app_create_task(v_app, '  QA new task  ', v_client, v_cp_peer, DATE '2026-12-30');
  RESET ROLE;
  SELECT * INTO v_row FROM public.tasks WHERE id = v_task;
  IF v_row.title <> 'QA new task' OR v_row.tenant_id <> v_app OR v_row.agency_id <> v_app_agency
    OR v_row.client_id <> v_client OR v_row.campaigner_id <> v_cp_peer
    OR v_row.due_date <> DATE '2026-12-30' OR v_row.status <> 'open' OR v_row.created_by <> v_owner THEN
    RAISE EXCEPTION 'owner: created task has wrong fields: %', row_to_json(v_row);
  END IF;

  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, 'QA x', v_other_client, NULL, NULL);
    RAISE EXCEPTION 'owner: another org''s client must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, 'QA x', v_client, v_other_cp, NULL);
    RAISE EXCEPTION 'owner: another org''s campaigner must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, '   ', v_client, NULL, NULL);
    RAISE EXCEPTION 'owner: an empty title must be refused';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.carmen_app_create_task(v_other, 'QA x', v_other_client, NULL, NULL);
    RAISE EXCEPTION 'owner: a tenant the caller is not in must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Campaigner: an assigned client works and the task is theirs by default; others refused.
  PERFORM pg_temp.qa_sign_in(v_camp_user);
  SET LOCAL ROLE authenticated;
  v_task := public.carmen_app_create_task(v_app, 'QA camp task', v_client, NULL, NULL);
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, 'QA x', v_unassigned_client, NULL, NULL);
    RAISE EXCEPTION 'campaigner: a client not assigned to them must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  SELECT count(*) INTO v_rows FROM public.carmen_app_list_tasks(v_app, 'open', CURRENT_DATE) WHERE id = v_task;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'campaigner: the new task must show in their open list';
  END IF;
  RESET ROLE;
  IF (SELECT campaigner_id FROM public.tasks WHERE id = v_task) IS DISTINCT FROM v_cp THEN
    RAISE EXCEPTION 'campaigner: a task with nobody picked must be assigned to them';
  END IF;

  -- Member without a task role: refused.
  PERFORM pg_temp.qa_sign_in(v_viewer);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, 'QA x', v_client, NULL, NULL);
    RAISE EXCEPTION 'viewer: a member without a task role must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Anon: no execute grant.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.carmen_app_create_task(v_app, 'QA x', v_client, NULL, NULL);
    RAISE EXCEPTION 'anon: creating a task must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.carmen_app_task_campaigners(v_app, NULL);
    RAISE EXCEPTION 'anon: listing campaigners must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  RAISE NOTICE 'carmen_app_create_task: all checks passed';
END
$test$;

ROLLBACK;
