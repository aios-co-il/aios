-- Not-relevant leads and the "new" → "contacted" move
-- (20261208130000_leads_hide_not_relevant_and_contacted): get_leads_by_stages
-- drops p_hide_response_statuses from leads and counts but keeps leads with no
-- response status; a "new" lead that gets a response status moves to
-- "contacted", a lead already past "new" stays, and a tenant with no
-- "contacted" stage keeps it in "new". Synthetic users, tenants and leads in
-- one rolled-back transaction.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_tenant uuid;
  v_bare uuid;
  v_new uuid;
  v_later uuid;
  v_bare_lead uuid;
  v_result jsonb;
  v_names text;
  v_status text;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_owner, 'qa-not-relevant-' || v_owner || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK not relevant', 'qa-not-relevant-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK no contacted', 'qa-no-contacted-' || v_tag) RETURNING id INTO v_bare;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_owner, 'owner', v_tenant);
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label) VALUES
    (v_tenant, 'new', 'New'), (v_tenant, 'contacted', 'Contacted'),
    (v_tenant, 'meeting_scheduled', 'Meeting'), (v_bare, 'new', 'New')
    ON CONFLICT (tenant_id, stage_key) DO NOTHING;
  DELETE FROM public.lead_pipeline_stages WHERE tenant_id = v_bare AND stage_key = 'contacted';

  INSERT INTO public.leads (tenant_id, company_name, status, response_status) VALUES
    (v_tenant, 'QA relevant', 'meeting_scheduled', 'in_progress'),
    (v_tenant, 'QA no status', 'meeting_scheduled', NULL),
    (v_tenant, 'QA not relevant', 'meeting_scheduled', 'not_relevant');
  INSERT INTO public.leads (tenant_id, company_name, status) VALUES (v_tenant, 'QA new', 'new') RETURNING id INTO v_new;
  INSERT INTO public.leads (tenant_id, company_name, status) VALUES (v_tenant, 'QA later', 'meeting_scheduled') RETURNING id INTO v_later;
  INSERT INTO public.leads (tenant_id, company_name, status) VALUES (v_bare, 'QA bare', 'new') RETURNING id INTO v_bare_lead;

  -- The "new" → "contacted" move.
  UPDATE public.leads SET response_status = 'no_answer_1' WHERE id = v_new;
  SELECT status INTO v_status FROM public.leads WHERE id = v_new;
  IF v_status IS DISTINCT FROM 'contacted' THEN
    RAISE EXCEPTION 'a new lead with a response status should move to contacted, got %', v_status;
  END IF;

  UPDATE public.leads SET response_status = 'not_relevant' WHERE id = v_later;
  SELECT status INTO v_status FROM public.leads WHERE id = v_later;
  IF v_status IS DISTINCT FROM 'meeting_scheduled' THEN
    RAISE EXCEPTION 'a lead past new should keep its stage, got %', v_status;
  END IF;

  UPDATE public.leads SET response_status = 'no_answer_1' WHERE id = v_bare_lead;
  SELECT status INTO v_status FROM public.leads WHERE id = v_bare_lead;
  IF v_status IS DISTINCT FROM 'new' THEN
    RAISE EXCEPTION 'a tenant without contacted should keep the lead in new, got %', v_status;
  END IF;

  -- Hiding not-relevant leads in the kanban RPC.
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  v_result := public.get_leads_by_stages(
    p_tenant_id => v_tenant,
    p_hide_response_statuses => ARRAY['not_relevant']
  );
  SELECT string_agg(l->>'company_name', ',' ORDER BY l->>'company_name') INTO v_names
  FROM jsonb_array_elements(v_result->'meeting_scheduled'->'leads') l;
  IF v_names IS DISTINCT FROM 'QA no status,QA relevant'
    OR (v_result->'meeting_scheduled'->>'total_count')::int <> 2 THEN
    RAISE EXCEPTION 'hidden response statuses should drop from leads and counts, got % (%)',
      v_names, v_result->'meeting_scheduled'->>'total_count';
  END IF;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant);
  IF (v_result->'meeting_scheduled'->>'total_count')::int <> 4 THEN
    RAISE EXCEPTION 'without p_hide_response_statuses every lead should count, got %',
      v_result->'meeting_scheduled'->>'total_count';
  END IF;

  RESET ROLE;
END;
$test$;

SELECT 'Not-relevant hide and new→contacted move passed';

ROLLBACK;
