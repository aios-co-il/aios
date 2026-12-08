-- Leads follow-up filter (20261207161000_leads_follow_up_today_filter):
-- get_leads_by_stages returns only today's follow-ups (Israeli day) for
-- "today", only earlier ones for "overdue", both for both, the tag RPCs
-- follow the same filter, and anon cannot call get_leads_by_stages. Synthetic tenant and leads inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_tenant uuid;
  v_today date := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
  v_chat_tag uuid;
  v_result jsonb;
  v_names text;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_owner, 'qa-follow-up-' || v_owner || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK follow-up', 'qa-follow-up-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_owner, 'owner', v_tenant);
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label) VALUES (v_tenant, 'new', 'New')
    ON CONFLICT (tenant_id, stage_key) DO NOTHING;
  INSERT INTO public.leads (tenant_id, company_name, status, follow_up_date) VALUES
    (v_tenant, 'QA today', 'new', v_today),
    (v_tenant, 'QA late', 'new', v_today - 3),
    (v_tenant, 'QA later', 'new', v_today + 2),
    (v_tenant, 'QA none', 'new', NULL);
  INSERT INTO public.chat_tags (tenant_id, name) VALUES (v_tenant, 'QA tag') RETURNING id INTO v_chat_tag;
  INSERT INTO public.chat_contact_tags (tag_id, user_id, tenant_id, lead_id)
  SELECT v_chat_tag, v_owner, v_tenant, l.id FROM public.leads l WHERE l.tenant_id = v_tenant;

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant, p_follow_up_today => true);
  SELECT string_agg(l->>'company_name', ',' ORDER BY l->>'company_name') INTO v_names
  FROM jsonb_array_elements(v_result->'new'->'leads') l;
  IF v_names IS DISTINCT FROM 'QA today' OR (v_result->'new'->>'total_count')::int <> 1 THEN
    RAISE EXCEPTION 'today must return only today''s follow-up, got % (count %)', v_names, v_result->'new'->>'total_count';
  END IF;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant, p_follow_up_overdue => true);
  SELECT string_agg(l->>'company_name', ',' ORDER BY l->>'company_name') INTO v_names
  FROM jsonb_array_elements(v_result->'new'->'leads') l;
  IF v_names IS DISTINCT FROM 'QA late' THEN
    RAISE EXCEPTION 'overdue must return only earlier follow-ups, got %', v_names;
  END IF;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant, p_follow_up_today => true, p_follow_up_overdue => true);
  SELECT string_agg(l->>'company_name', ',' ORDER BY l->>'company_name') INTO v_names
  FROM jsonb_array_elements(v_result->'new'->'leads') l;
  IF v_names IS DISTINCT FROM 'QA late,QA today' THEN
    RAISE EXCEPTION 'today and overdue must return both, got %', v_names;
  END IF;

  IF public.count_leads_by_tags(v_tenant, ARRAY[v_chat_tag], NULL, true, false) <> 1 THEN
    RAISE EXCEPTION 'tag count with today must count only today''s follow-up';
  END IF;

  SELECT string_agg(l.company_name, ',' ORDER BY l.company_name) INTO v_names
  FROM public.get_leads_by_tags(v_tenant, ARRAY[v_chat_tag], NULL, 50, 0, false, true) l;
  IF v_names IS DISTINCT FROM 'QA late' THEN
    RAISE EXCEPTION 'tag page with overdue must return only earlier follow-ups, got %', v_names;
  END IF;

  IF public.count_leads_by_tags(v_tenant, ARRAY[v_chat_tag]) <> 4 THEN
    RAISE EXCEPTION 'tag count without a follow-up filter must count every tagged lead';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;

DO $$ BEGIN
  IF has_function_privilege('anon',
    'public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[])',
    'EXECUTE') THEN
    RAISE EXCEPTION 'get_leads_by_stages must not be callable by anon';
  END IF;
END $$;
SELECT 'Leads follow-up filter: today, overdue, both and anon passed' AS result;
ROLLBACK;
