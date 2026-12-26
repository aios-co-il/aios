-- Carmen Android app recording actions (20261224203000): a member renames, assigns and
-- deletes their own upload in the app's org while the website has another org open, and
-- picks only clients and leads their role shows there. A peer, a non-member, another org's
-- target and anon are refused. Rolls back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- Runs p_sql as the current role and fails unless it raises p_state.
CREATE FUNCTION pg_temp.qa_refused(p_what text, p_sql text, p_state text)
RETURNS void
LANGUAGE plpgsql
AS $fn$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> p_state THEN
      RAISE EXCEPTION '%: expected %, got % (%)', p_what, p_state, SQLSTATE, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION '%: was not refused', p_what;
END;
$fn$;

-- Fails unless the signed-in user may pick exactly these names, in this order.
CREATE FUNCTION pg_temp.qa_targets(p_what text, p_tenant uuid, p_kind text, p_names text[], p_search text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_names text[] := ARRAY(SELECT name FROM public.carmen_app_recording_targets(p_tenant, p_kind, p_search));
BEGIN
  IF v_names <> p_names THEN
    RAISE EXCEPTION '%: expected %, got %', p_what, p_names, v_names;
  END IF;
END;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_campaigner_user uuid := gen_random_uuid();
  v_sales_user uuid := gen_random_uuid();
  v_manager uuid := gen_random_uuid();
  v_plain uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_users uuid[] := ARRAY[v_owner, v_campaigner_user, v_sales_user, v_manager, v_plain, v_outsider];
  v_site uuid;
  v_app uuid;
  v_agency uuid;
  v_other_agency uuid;
  v_site_agency uuid;
  v_campaigner uuid;
  v_sales_person uuid;
  v_client uuid;
  v_other_client uuid;
  v_site_client uuid;
  v_lead uuid;
  v_other_lead uuid;
  v_archived_lead uuid;
  v_path text;
  v_id uuid;
  v_list record;
  v_row public.zoom_recordings;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-app-act-' || u || '@example.invalid' FROM unnest(v_users) AS u;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site org', 'qa-aa-site-' || v_tag) RETURNING id INTO v_site;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK app org', 'qa-aa-app-' || v_tag) RETURNING id INTO v_app;

  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA agency', v_app) RETURNING id INTO v_agency;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA other agency', v_app) RETURNING id INTO v_other_agency;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA site agency', v_site) RETURNING id INTO v_site_agency;
  INSERT INTO public.campaigners (full_name, tenant_id, email)
  VALUES ('QA campaigner', v_app, 'qa-c-' || v_tag || '@example.invalid') RETURNING id INTO v_campaigner;
  INSERT INTO public.sales_people (full_name, tenant_id, agency_id, email)
  VALUES ('QA sales', v_app, v_other_agency, 'qa-s-' || v_tag || '@example.invalid') RETURNING id INTO v_sales_person;

  INSERT INTO public.profiles (id, full_name, email)
  SELECT u, 'QA', 'qa-app-act-' || u || '@example.invalid' FROM unnest(v_users) AS u
  ON CONFLICT (id) DO NOTHING;
  UPDATE public.profiles SET campaigner_id = v_campaigner WHERE id = v_campaigner_user;
  UPDATE public.profiles SET sales_person_id = v_sales_person WHERE id = v_sales_user;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_app, v_owner, 'owner'), (v_site, v_owner, 'owner'),
    (v_app, v_campaigner_user, 'campaigner'),
    (v_app, v_sales_user, 'sales_person'),
    (v_app, v_manager, 'team_manager'),
    -- Owner of the website's org only: that role gives nothing in the app's org.
    (v_app, v_plain, 'member'), (v_site, v_plain, 'owner'),
    (v_site, v_outsider, 'owner');
  DELETE FROM public.user_roles WHERE user_id = ANY (v_users);
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_app), (v_owner, 'owner', v_site),
    (v_campaigner_user, 'campaigner', v_app),
    (v_sales_user, 'sales_person', v_app),
    (v_manager, 'team_manager', v_app),
    (v_plain, 'owner', v_site),
    (v_outsider, 'owner', v_site);
  INSERT INTO public.user_managed_agencies (user_id, agency_id) VALUES (v_manager, v_agency);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_site), (v_plain, v_site), (v_outsider, v_site)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;

  INSERT INTO public.clients (name, agency_id, tenant_id) VALUES ('B client', v_agency, v_app) RETURNING id INTO v_client;
  INSERT INTO public.clients (name, agency_id, tenant_id, status)
  VALUES ('A paused', v_other_agency, v_app, 'paused') RETURNING id INTO v_other_client;
  INSERT INTO public.clients (name, agency_id, tenant_id)
  VALUES ('Site client', v_site_agency, v_site) RETURNING id INTO v_site_client;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client, v_campaigner);

  INSERT INTO public.leads (company_name, contact_name, tenant_id, agency_id, sales_person_id, created_at)
  VALUES ('Acme', 'Dana', v_app, v_agency, v_sales_person, now() - interval '2 days') RETURNING id INTO v_lead;
  INSERT INTO public.leads (company_name, tenant_id, agency_id, created_at)
  VALUES ('Other lead', v_app, v_other_agency, now()) RETURNING id INTO v_other_lead;
  INSERT INTO public.leads (company_name, tenant_id, agency_id, archived_at)
  VALUES ('Archived lead', v_app, v_agency, now()) RETURNING id INTO v_archived_lead;

  v_path := v_app || '/app/' || v_owner || '/1.m4a';
  INSERT INTO storage.objects (bucket_id, name) VALUES
    ('recordings', v_path),
    ('recordings', v_app || '/app/' || v_campaigner_user || '/1.m4a');

  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  v_id := public.carmen_app_create_recording(v_app, v_path, NULL);

  -- What each role may pick in the app's org.
  PERFORM pg_temp.qa_targets('owner clients', v_app, 'client', ARRAY['B client', 'A paused']);
  PERFORM pg_temp.qa_targets('owner leads', v_app, 'lead', ARRAY['Other lead', 'Dana']);
  PERFORM pg_temp.qa_targets('search by company', v_app, 'lead', ARRAY['Dana'], ' ACME ');
  PERFORM pg_temp.qa_targets('search is literal', v_app, 'lead', ARRAY[]::text[], '%');
  PERFORM pg_temp.qa_refused('unknown kind', format(
    'SELECT * FROM public.carmen_app_recording_targets(%L, %L)', v_app, 'agency'), '22023');

  -- Rename.
  PERFORM public.carmen_app_rename_recording(v_app, v_id, '  שם חדש ');
  PERFORM pg_temp.qa_refused('empty name', format(
    'SELECT public.carmen_app_rename_recording(%L, %L, %L)', v_app, v_id, '  '), '22023');
  PERFORM pg_temp.qa_refused('rename under another org', format(
    'SELECT public.carmen_app_rename_recording(%L, %L, %L)', v_site, v_id, 'x'), 'P0002');

  -- Assign to a client, then to a lead, then to nothing.
  PERFORM public.carmen_app_assign_recording(v_app, v_id, 'client', v_client);
  RESET ROLE;
  SELECT * INTO v_row FROM public.zoom_recordings WHERE id = v_id;
  IF v_row.meeting_topic <> 'שם חדש' OR NOT v_row.topic_set_manually THEN
    RAISE EXCEPTION 'the new name was stored wrong: %', v_row;
  END IF;
  IF v_row.client_id <> v_client OR v_row.lead_id IS NOT NULL OR v_row.agency_id <> v_agency
    OR v_row.summary_scope <> 'client' THEN
    RAISE EXCEPTION 'the client was stored wrong: %', v_row;
  END IF;
  SET LOCAL ROLE authenticated;

  SELECT * INTO v_list FROM public.carmen_app_list_recordings(v_app);
  IF v_list.assigned_kind <> 'client' OR v_list.assigned_name <> 'B client' OR v_list.file_paths <> ARRAY[v_path] THEN
    RAISE EXCEPTION 'the list shows the assignment wrong: %', v_list;
  END IF;

  PERFORM public.carmen_app_assign_recording(v_app, v_id, 'lead', v_lead);
  SELECT * INTO v_list FROM public.carmen_app_list_recordings(v_app);
  IF v_list.assigned_kind <> 'lead' OR v_list.assigned_name <> 'Dana' THEN
    RAISE EXCEPTION 'the list shows the lead wrong: %', v_list;
  END IF;

  PERFORM pg_temp.qa_refused('another org''s client', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, %L)', v_app, v_id, 'client', v_site_client), 'P0002');
  PERFORM pg_temp.qa_refused('archived lead', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, %L)', v_app, v_id, 'lead', v_archived_lead), 'P0002');
  PERFORM pg_temp.qa_refused('a lead sent as a client', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, %L)', v_app, v_id, 'client', v_lead), 'P0002');
  PERFORM pg_temp.qa_refused('a kind without a target', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, NULL)', v_app, v_id, 'client'), '22023');

  RESET ROLE;
  SELECT * INTO v_row FROM public.zoom_recordings WHERE id = v_id;
  IF v_row.lead_id <> v_lead OR v_row.client_id IS NOT NULL OR v_row.agency_id IS NOT NULL
    OR v_row.summary_scope <> 'lead' THEN
    RAISE EXCEPTION 'the lead was stored wrong, or a refused call changed it: %', v_row;
  END IF;
  SET LOCAL ROLE authenticated;

  PERFORM public.carmen_app_assign_recording(v_app, v_id);
  SELECT * INTO v_list FROM public.carmen_app_list_recordings(v_app);
  IF v_list.assigned_kind IS NOT NULL OR v_list.assigned_name IS NOT NULL THEN
    RAISE EXCEPTION 'the assignment was not removed: %', v_list;
  END IF;

  -- Members with narrower roles pick only what their role shows, and never reach the
  -- owner's recording.
  PERFORM pg_temp.qa_sign_in(v_campaigner_user);
  PERFORM pg_temp.qa_targets('campaigner clients', v_app, 'client', ARRAY['B client']);
  PERFORM pg_temp.qa_targets('campaigner leads', v_app, 'lead', ARRAY[]::text[]);
  PERFORM pg_temp.qa_refused('peer rename', format(
    'SELECT public.carmen_app_rename_recording(%L, %L, %L)', v_app, v_id, 'x'), 'P0002');
  PERFORM pg_temp.qa_refused('peer assign', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, %L)', v_app, v_id, 'client', v_client), 'P0002');
  PERFORM pg_temp.qa_refused('peer delete', format(
    'SELECT public.carmen_app_delete_recording(%L, %L)', v_app, v_id), 'P0002');

  v_list := NULL;
  PERFORM public.carmen_app_create_recording(v_app, v_app || '/app/' || v_campaigner_user || '/1.m4a', NULL);
  SELECT * INTO v_list FROM public.carmen_app_list_recordings(v_app);
  PERFORM pg_temp.qa_refused('a client the campaigner does not see', format(
    'SELECT public.carmen_app_assign_recording(%L, %L, %L, %L)', v_app, v_list.id, 'client', v_other_client), 'P0002');
  -- The pipeline may assign one; its name stays hidden.
  RESET ROLE;
  UPDATE public.zoom_recordings SET client_id = v_other_client WHERE id = v_list.id;
  SET LOCAL ROLE authenticated;
  SELECT * INTO v_list FROM public.carmen_app_list_recordings(v_app);
  IF v_list.assigned_kind <> 'client' OR v_list.assigned_name IS NOT NULL THEN
    RAISE EXCEPTION 'campaigner: a hidden client''s name was shown: %', v_list;
  END IF;

  PERFORM pg_temp.qa_sign_in(v_sales_user);
  PERFORM pg_temp.qa_targets('sales leads', v_app, 'lead', ARRAY['Dana']);
  PERFORM pg_temp.qa_targets('sales clients', v_app, 'client', ARRAY[]::text[]);

  PERFORM pg_temp.qa_sign_in(v_manager);
  PERFORM pg_temp.qa_targets('manager clients', v_app, 'client', ARRAY['B client']);
  PERFORM pg_temp.qa_targets('manager leads', v_app, 'lead', ARRAY['Dana']);

  PERFORM pg_temp.qa_sign_in(v_plain);
  PERFORM pg_temp.qa_targets('member clients', v_app, 'client', ARRAY[]::text[]);
  PERFORM pg_temp.qa_targets('member leads', v_app, 'lead', ARRAY[]::text[]);

  PERFORM pg_temp.qa_sign_in(v_outsider);
  PERFORM pg_temp.qa_refused('outsider targets', format(
    'SELECT * FROM public.carmen_app_recording_targets(%L, %L)', v_app, 'client'), '42501');
  PERFORM pg_temp.qa_refused('outsider rename', format(
    'SELECT public.carmen_app_rename_recording(%L, %L, %L)', v_app, v_id, 'x'), '42501');
  PERFORM pg_temp.qa_refused('outsider assign', format(
    'SELECT public.carmen_app_assign_recording(%L, %L)', v_app, v_id), '42501');
  PERFORM pg_temp.qa_refused('outsider delete', format(
    'SELECT public.carmen_app_delete_recording(%L, %L)', v_app, v_id), '42501');
  PERFORM pg_temp.qa_refused('the internal helper', format(
    'SELECT * FROM public.carmen_app_visible_targets(%L)', v_site), '42501');

  -- Delete.
  PERFORM pg_temp.qa_sign_in(v_owner);
  PERFORM public.carmen_app_delete_recording(v_app, v_id);
  PERFORM pg_temp.qa_refused('delete twice', format(
    'SELECT public.carmen_app_delete_recording(%L, %L)', v_app, v_id), 'P0002');
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.zoom_recordings WHERE id = v_id) THEN
    RAISE EXCEPTION 'the recording was not deleted';
  END IF;

  SET LOCAL ROLE anon;
  PERFORM pg_temp.qa_refused('anon targets', format(
    'SELECT * FROM public.carmen_app_recording_targets(%L, %L)', v_app, 'client'), '42501');
  PERFORM pg_temp.qa_refused('anon delete', format(
    'SELECT public.carmen_app_delete_recording(%L, %L)', v_app, v_id), '42501');
  RESET ROLE;
END;
$test$;

ROLLBACK;
