-- Leads date range by follow-up day (20261208100000_leads_follow_up_date_range):
-- get_leads_by_stages and the tag RPCs find leads by "תאריך לחזרה" whatever
-- their creation day, and the tag RPCs honour the creation range they used to
-- ignore. Synthetic tenant and leads inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_tenant uuid;
  v_day date := DATE '2026-12-07';
  v_chat_tag uuid;
  v_result jsonb;
  v_names text;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_owner, 'qa-date-range-' || v_owner || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK date range', 'qa-date-range-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_owner, 'owner', v_tenant);
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label) VALUES (v_tenant, 'new', 'New')
    ON CONFLICT (tenant_id, stage_key) DO NOTHING;
  -- Created weeks earlier, due back on the day: the case the creation range missed.
  INSERT INTO public.leads (tenant_id, company_name, status, follow_up_date, created_at) VALUES
    (v_tenant, 'QA due old', 'new', v_day, TIMESTAMPTZ '2026-11-11 10:00+02'),
    (v_tenant, 'QA due later', 'new', v_day + 1, TIMESTAMPTZ '2026-11-12 10:00+02'),
    (v_tenant, 'QA created on day', 'new', NULL, TIMESTAMPTZ '2026-12-07 12:00+02');
  INSERT INTO public.chat_tags (tenant_id, name) VALUES (v_tenant, 'QA tag') RETURNING id INTO v_chat_tag;
  INSERT INTO public.chat_contact_tags (tag_id, user_id, tenant_id, lead_id)
  SELECT v_chat_tag, v_owner, v_tenant, l.id FROM public.leads l WHERE l.tenant_id = v_tenant;

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant, p_follow_up_from => v_day, p_follow_up_to => v_day);
  SELECT string_agg(l->>'company_name', ',' ORDER BY l->>'company_name') INTO v_names
  FROM jsonb_array_elements(v_result->'new'->'leads') l;
  IF v_names IS DISTINCT FROM 'QA due old' OR (v_result->'new'->>'total_count')::int <> 1 THEN
    RAISE EXCEPTION 'follow-up range must return the lead due that day, got % (count %)', v_names, v_result->'new'->>'total_count';
  END IF;

  IF public.count_leads_by_tags(v_tenant, ARRAY[v_chat_tag], p_follow_up_from => v_day, p_follow_up_to => v_day) <> 1 THEN
    RAISE EXCEPTION 'tag count must honour the follow-up range';
  END IF;

  SELECT string_agg(l.company_name, ',' ORDER BY l.company_name) INTO v_names
  FROM public.get_leads_by_tags(v_tenant, ARRAY[v_chat_tag],
    p_start_date => TIMESTAMPTZ '2026-12-07 00:00+02', p_end_date => TIMESTAMPTZ '2026-12-07 23:59:59+02') l;
  IF v_names IS DISTINCT FROM 'QA created on day' THEN
    RAISE EXCEPTION 'tag page must honour the creation range, got %', v_names;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;

SELECT 'Leads date range: follow-up day, tag follow-up range and tag creation range passed' AS result;
ROLLBACK;
