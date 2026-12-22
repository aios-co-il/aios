-- Report switch audit (20261214070000_report_switch_audit): switching a report
-- table on or off records when, who and through what. A signed-in person is
-- recorded as themselves ('app') and cannot rewrite the stamp alone; a
-- service-role writer that sends a fresh changed_at may name the user and
-- 'carmen', and one that does not is 'system'; the client-status
-- trigger is 'client_status'; rewriting the same value keeps the stamp.
-- anon and authenticated cannot execute the trigger function. Without the
-- migration the columns are missing and the test fails. Synthetic rows, full
-- rollback.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid := gen_random_uuid();
  v_agency uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
  v_person uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_by_hand uuid := gen_random_uuid();
  v_by_carmen uuid := gen_random_uuid();
  v_with_client uuid := gen_random_uuid();
  v_tag text := left(gen_random_uuid()::text, 8);
  v_row record;
  v_stamp timestamptz;
BEGIN
  IF to_regprocedure('public.record_campaign_active_change()') IS NULL THEN
    RAISE EXCEPTION 'report switch audit: public.record_campaign_active_change() is missing';
  END IF;
  IF has_function_privilege('anon', 'public.record_campaign_active_change()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_campaign_active_change()', 'EXECUTE') THEN
    RAISE EXCEPTION 'report switch audit: anon or authenticated can execute the trigger function';
  END IF;

  -- Fixture: two users, an active client with three reports that are on.
  INSERT INTO auth.users (id, email) VALUES
    (v_person, 'qa-switch-' || v_tag || '@example.test'),
    (v_other, 'qa-switch-other-' || v_tag || '@example.test');
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA switch ' || v_tag, 'qa-switch-' || v_tag);
  INSERT INTO public.agencies (id, tenant_id, name) VALUES (v_agency, v_tenant, 'QA agency');
  INSERT INTO public.clients (id, tenant_id, agency_id, name, status) VALUES
    (v_client, v_tenant, v_agency, 'QA switch client', 'active');
  INSERT INTO public.crm_tables (id, tenant_id, client_id, name, slug, integration_type, campaign_active) VALUES
    (v_by_hand, v_tenant, v_client, 'QA by hand', 'qa-hand-' || v_tag, 'facebook_insights', true),
    (v_by_carmen, v_tenant, v_client, 'QA by carmen', 'qa-carmen-' || v_tag, 'facebook_insights', true),
    (v_with_client, v_tenant, v_client, 'QA with client', 'qa-client-' || v_tag, 'google_ads', true);

  -- A signed-in person switches a report off in the app, naming someone else.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_person, 'role', 'authenticated')::text, true);
  UPDATE public.crm_tables
  SET campaign_active = false, campaign_active_changed_by = v_other, campaign_active_changed_via = 'system'
  WHERE id = v_by_hand;
  SELECT * INTO v_row FROM public.crm_tables WHERE id = v_by_hand;
  IF v_row.campaign_active_changed_by IS DISTINCT FROM v_person
     OR v_row.campaign_active_changed_via IS DISTINCT FROM 'app'
     OR v_row.campaign_active_changed_at IS NULL THEN
    RAISE EXCEPTION 'report switch audit: the app switch-off was not stamped with the signed-in person (%, %)',
      v_row.campaign_active_changed_by, v_row.campaign_active_changed_via;
  END IF;
  v_stamp := v_row.campaign_active_changed_at;

  -- The same person tries to rewrite the stamp alone, then rewrites the same value.
  UPDATE public.crm_tables SET campaign_active_changed_by = v_other, campaign_active_changed_at = now() - interval '9 days'
  WHERE id = v_by_hand;
  UPDATE public.crm_tables SET campaign_active = false WHERE id = v_by_hand;
  SELECT * INTO v_row FROM public.crm_tables WHERE id = v_by_hand;
  IF v_row.campaign_active_changed_by IS DISTINCT FROM v_person
     OR v_row.campaign_active_changed_at IS DISTINCT FROM v_stamp THEN
    RAISE EXCEPTION 'report switch audit: a signed-in caller rewrote the stamp without switching';
  END IF;

  -- Carmen's tool (service role) switches a report off for a named user,
  -- then on and off again for the same user.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  UPDATE public.crm_tables
  SET campaign_active = false, campaign_active_changed_by = v_other, campaign_active_changed_via = 'carmen',
      campaign_active_changed_at = clock_timestamp()
  WHERE id = v_by_carmen;
  UPDATE public.crm_tables
  SET campaign_active = true, campaign_active_changed_by = v_other, campaign_active_changed_via = 'carmen',
      campaign_active_changed_at = clock_timestamp()
  WHERE id = v_by_carmen;
  UPDATE public.crm_tables
  SET campaign_active = false, campaign_active_changed_by = v_other, campaign_active_changed_via = 'carmen',
      campaign_active_changed_at = clock_timestamp()
  WHERE id = v_by_carmen;
  SELECT * INTO v_row FROM public.crm_tables WHERE id = v_by_carmen;
  IF v_row.campaign_active_changed_by IS DISTINCT FROM v_other
     OR v_row.campaign_active_changed_via IS DISTINCT FROM 'carmen' THEN
    RAISE EXCEPTION 'report switch audit: Carmen''s switch-off was not stamped (%, %)',
      v_row.campaign_active_changed_by, v_row.campaign_active_changed_via;
  END IF;

  -- The client stops being active: its last report goes off with it.
  UPDATE public.clients SET status = 'paused' WHERE id = v_client;
  SELECT * INTO v_row FROM public.crm_tables WHERE id = v_with_client;
  IF v_row.campaign_active OR v_row.campaign_active_changed_via IS DISTINCT FROM 'client_status' THEN
    RAISE EXCEPTION 'report switch audit: the client-status switch-off was not stamped client_status (%)',
      v_row.campaign_active_changed_via;
  END IF;

  -- A plain service-role write that names nobody is 'system' with no user,
  -- even right after Carmen named one.
  UPDATE public.crm_tables SET campaign_active = true WHERE id = v_by_carmen;
  SELECT * INTO v_row FROM public.crm_tables WHERE id = v_by_carmen;
  IF v_row.campaign_active_changed_by IS NOT NULL
     OR v_row.campaign_active_changed_via IS DISTINCT FROM 'system' THEN
    RAISE EXCEPTION 'report switch audit: an anonymous service-role switch kept the previous user (%, %)',
      v_row.campaign_active_changed_by, v_row.campaign_active_changed_via;
  END IF;
END;
$test$;
ROLLBACK;
