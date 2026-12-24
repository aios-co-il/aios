-- Lead stage and response-status history (20261224160000_lead_status_events):
-- every change of leads.status or leads.response_status leaves a dated row with
-- the old and new value, their names and who made it; only the trigger writes it.
-- A signed-in user reads the history of exactly the leads they see
-- (20261224170000_lead_status_events_read). Synthetic users, tenants and leads
-- in one rolled-back transaction.
BEGIN;

-- The lead's history as one line per row, oldest first.
CREATE FUNCTION pg_temp.history(p_lead uuid) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(
    concat_ws('|', e.field, e.kind, coalesce(e.old_value, '-'), coalesce(e.new_value, '-')),
    ', ' ORDER BY e.changed_at, e.field DESC
  )
  FROM public.lead_status_events e WHERE e.lead_id = p_lead;
$$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_other_owner uuid := gen_random_uuid();
  v_sales uuid := gen_random_uuid();
  v_agency uuid;
  v_sales_person uuid;
  v_tenant uuid;
  v_other uuid;
  v_lead uuid;
  v_other_lead uuid;
  v_unlogged_lead uuid;
  v_reader uuid;
  v_own_rows bigint;
  v_other_rows bigint;
  v_count bigint;
  v_role text;
  v_row public.lead_status_events;
BEGIN
  -- Access: closed to anon, read-only for authenticated and service_role.
  IF has_table_privilege('anon', 'public.lead_status_events', 'SELECT') THEN
    RAISE EXCEPTION 'anon must not read lead_status_events';
  END IF;
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_table_privilege(v_role, 'public.lead_status_events', 'INSERT, UPDATE, DELETE, TRUNCATE') THEN
      RAISE EXCEPTION '% must not write lead_status_events', v_role;
    END IF;
    IF has_function_privilege(v_role, 'public.leads_record_status_events()', 'EXECUTE')
       OR has_function_privilege(v_role, 'public.lead_status_label(uuid, text, text)', 'EXECUTE') THEN
      RAISE EXCEPTION '% must not call the history functions', v_role;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('service_role', 'public.lead_status_events', 'SELECT')
     OR has_table_privilege('service_role', 'public.lead_status_events', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'service_role must read lead_status_events and not write it';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.lead_status_events'::regclass) THEN
    RAISE EXCEPTION 'lead_status_events must have RLS on';
  END IF;

  INSERT INTO auth.users (id, email) VALUES (v_owner, 'qa-status-events-' || v_owner || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK status events', 'qa-status-events-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK status events 2', 'qa-status-events-2-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_owner, 'owner', v_tenant);
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label) VALUES
    (v_tenant, 'new', 'QA New'), (v_tenant, 'contacted', 'QA Contacted'),
    (v_tenant, 'qa_agreement', 'QA Agreement'), (v_other, 'new', 'QA Other New')
    ON CONFLICT (tenant_id, stage_key) DO UPDATE SET label = EXCLUDED.label, is_active = true;
  INSERT INTO public.lead_statuses (tenant_id, status_key, label) VALUES
    (v_tenant, 'qa_waiting', 'QA Waiting'), (v_other, 'qa_waiting', 'QA Other Waiting');

  -- 1. A new lead: its stage, and no row for a response status it lacks.
  INSERT INTO public.leads (tenant_id, company_name, status, response_status)
  VALUES (v_tenant, 'QA lead', 'new', 'no_status') RETURNING id INTO v_lead;
  IF pg_temp.history(v_lead) IS DISTINCT FROM 'stage|created|-|new' THEN
    RAISE EXCEPTION 'new lead: got %', pg_temp.history(v_lead);
  END IF;

  -- 2. Updates that change neither value add nothing.
  UPDATE public.leads SET notes = 'QA', status = 'new', response_status = NULL WHERE id = v_lead;
  IF pg_temp.history(v_lead) IS DISTINCT FROM 'stage|created|-|new' THEN
    RAISE EXCEPTION 'no change: got %', pg_temp.history(v_lead);
  END IF;

  -- 3. A signed-in owner sets a response status. leads_move_new_to_contacted
  --    moves the stage in the same update, and both changes are recorded.
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.leads SET response_status = 'qa_waiting' WHERE id = v_lead;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  IF pg_temp.history(v_lead) IS DISTINCT FROM
    'stage|created|-|new, stage|changed|new|contacted, response_status|changed|-|qa_waiting'
  THEN
    RAISE EXCEPTION 'status set by a user: got %', pg_temp.history(v_lead);
  END IF;

  SELECT count(*) INTO v_count FROM public.lead_status_events
  WHERE lead_id = v_lead AND kind = 'changed' AND changed_by = v_owner AND tenant_id = v_tenant;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'both changes must carry the user and the lead''s tenant, got %', v_count;
  END IF;

  -- 4. A change with no signed-in user has no changed_by and keeps the names.
  UPDATE public.leads SET status = 'qa_agreement' WHERE id = v_lead;
  SELECT * INTO v_row FROM public.lead_status_events
  WHERE lead_id = v_lead AND field = 'stage' ORDER BY changed_at DESC LIMIT 1;
  IF v_row.changed_by IS NOT NULL
     OR v_row.old_label IS DISTINCT FROM 'QA Contacted'
     OR v_row.new_label IS DISTINCT FROM 'QA Agreement'
     OR v_row.changed_at NOT BETWEEN now() AND clock_timestamp() THEN
    RAISE EXCEPTION 'system change: got %', to_jsonb(v_row);
  END IF;

  -- 5. Clearing the response status is a change to nothing.
  UPDATE public.leads SET response_status = 'no_status' WHERE id = v_lead;
  SELECT * INTO v_row FROM public.lead_status_events
  WHERE lead_id = v_lead AND field = 'response_status' ORDER BY changed_at DESC LIMIT 1;
  IF v_row.old_value IS DISTINCT FROM 'qa_waiting' OR v_row.new_value IS NOT NULL THEN
    RAISE EXCEPTION 'cleared status: got %', to_jsonb(v_row);
  END IF;

  -- 6. Another tenant's lead: its own tenant and its own names for the same keys.
  INSERT INTO public.leads (tenant_id, company_name, status, response_status)
  VALUES (v_other, 'QA other lead', 'new', 'qa_waiting') RETURNING id INTO v_other_lead;
  SELECT count(*) INTO v_count FROM public.lead_status_events
  WHERE lead_id = v_other_lead AND tenant_id = v_other AND kind = 'created'
    AND new_label IN ('QA Other New', 'QA Other Waiting');
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'other tenant: expected 2 rows with its own names, got %', v_count;
  END IF;

  -- 7. Each signed-in user reads the history of the leads they see: the owner
  --    all of their tenant's and none of another's, the other owner the
  --    reverse, and a sales person only leads assigned to them.
  INSERT INTO auth.users (id, email) VALUES
    (v_other_owner, 'qa-status-events-' || v_other_owner || '@example.invalid'),
    (v_sales, 'qa-status-events-' || v_sales || '@example.invalid');
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_other, v_other_owner, 'owner'), (v_tenant, v_sales, 'sales_person');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_other_owner, 'owner', v_other), (v_sales, 'sales_person', v_tenant);

  FOREACH v_reader IN ARRAY ARRAY[v_owner, v_other_owner, v_sales] LOOP
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_reader, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) FILTER (WHERE lead_id = v_lead), count(*) FILTER (WHERE lead_id = v_other_lead)
    INTO v_own_rows, v_other_rows FROM public.lead_status_events;
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);
    IF (v_own_rows > 0) IS DISTINCT FROM (v_reader = v_owner)
       OR (v_other_rows > 0) IS DISTINCT FROM (v_reader = v_other_owner) THEN
      RAISE EXCEPTION 'reader % (owner %, other owner %, sales %) sees % and % rows',
        v_reader, v_owner, v_other_owner, v_sales, v_own_rows, v_other_rows;
    END IF;
  END LOOP;

  -- Assigning the lead to the sales person opens its history, and no other's.
  INSERT INTO public.agencies (tenant_id, name) VALUES (v_tenant, 'QA ROLLBACK status events')
    RETURNING id INTO v_agency;
  INSERT INTO public.sales_people (tenant_id, agency_id, full_name)
    VALUES (v_tenant, v_agency, 'QA sales') RETURNING id INTO v_sales_person;
  INSERT INTO public.profiles (id, email, sales_person_id)
    VALUES (v_sales, 'qa-status-events-' || v_sales || '@example.invalid', v_sales_person)
    ON CONFLICT (id) DO UPDATE SET sales_person_id = EXCLUDED.sales_person_id;
  UPDATE public.leads SET sales_person_id = v_sales_person WHERE id = v_lead;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_sales, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) FILTER (WHERE lead_id = v_lead), count(*) FILTER (WHERE lead_id <> v_lead)
  INTO v_own_rows, v_other_rows FROM public.lead_status_events;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  IF v_own_rows = 0 OR v_other_rows <> 0 THEN
    RAISE EXCEPTION 'assigned sales person sees % rows of the lead and % of others', v_own_rows, v_other_rows;
  END IF;

  -- 8. A lead moved to another tenant starts over there: its current values with
  --    the new tenant's names, and nothing of what the other tenant recorded.
  UPDATE public.leads SET tenant_id = v_tenant, agency_id = NULL WHERE id = v_other_lead;
  SELECT count(*) INTO v_count FROM public.lead_status_events
  WHERE lead_id = v_other_lead AND tenant_id = v_tenant AND kind = 'baseline'
    AND old_value IS NULL AND old_label IS NULL
    AND (field, new_value, new_label) IN (
      ('stage', (SELECT status FROM public.leads WHERE id = v_other_lead), 'QA New'),
      ('response_status', 'qa_waiting', 'QA Waiting'));
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'moved lead: expected 2 baseline rows, got %',
      (SELECT jsonb_agg(to_jsonb(e)) FROM public.lead_status_events e WHERE lead_id = v_other_lead);
  END IF;

  -- 9. After the move the first tenant's owner reads none of its history, and the
  --    new tenant's owner reads only what started there.
  FOREACH v_reader IN ARRAY ARRAY[v_owner, v_other_owner] LOOP
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_reader, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) FILTER (WHERE tenant_id = v_tenant), count(*) FILTER (WHERE tenant_id <> v_tenant)
    INTO v_own_rows, v_other_rows FROM public.lead_status_events WHERE lead_id = v_other_lead;
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);
    IF v_other_rows <> 0 OR v_own_rows <> (CASE WHEN v_reader = v_owner THEN 2 ELSE 0 END) THEN
      RAISE EXCEPTION 'moved lead: reader % (owner %, other owner %) sees % new and % old rows',
        v_reader, v_owner, v_other_owner, v_own_rows, v_other_rows;
    END IF;
  END LOOP;

  -- 10. A history that can't be written never blocks a lead: the insert and the
  --     update go through without rows, and recording resumes afterwards.
  ALTER TABLE public.lead_status_events ADD CONSTRAINT qa_broken_history CHECK (false) NOT VALID;
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant, 'QA lead without history', 'new') RETURNING id INTO v_unlogged_lead;
  UPDATE public.leads SET status = 'contacted' WHERE id = v_unlogged_lead;
  ALTER TABLE public.lead_status_events DROP CONSTRAINT qa_broken_history;
  IF (SELECT status FROM public.leads WHERE id = v_unlogged_lead) IS DISTINCT FROM 'contacted'
     OR pg_temp.history(v_unlogged_lead) IS NOT NULL THEN
    RAISE EXCEPTION 'broken history: lead must be saved without rows, got %', pg_temp.history(v_unlogged_lead);
  END IF;
  UPDATE public.leads SET status = 'qa_agreement' WHERE id = v_unlogged_lead;
  IF pg_temp.history(v_unlogged_lead) IS DISTINCT FROM 'stage|changed|contacted|qa_agreement' THEN
    RAISE EXCEPTION 'history must resume, got %', pg_temp.history(v_unlogged_lead);
  END IF;

  -- 11. A deleted lead takes its history with it.
  DELETE FROM public.leads WHERE id = v_other_lead;
  IF EXISTS (SELECT 1 FROM public.lead_status_events WHERE lead_id = v_other_lead) THEN
    RAISE EXCEPTION 'history must go with its lead';
  END IF;

  RAISE NOTICE 'lead status events: access, create, change, actor, names, tenant, readers, broken history and cascade passed';
END
$test$;

ROLLBACK;
