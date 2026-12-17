-- Orphan kanban bucket, status validation, stage-delete lock (#1692 follow-up).
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_tenant_cascade uuid;
  v_stage_a uuid;
  v_orphan_lead uuid;
  v_result jsonb;
  v_blocked boolean;
  v_count bigint;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK orphan A', 'qa-orphan-a-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK orphan B', 'qa-orphan-b-' || v_tag) RETURNING id INTO v_tenant_b;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK orphan cascade', 'qa-orphan-c-' || v_tag) RETURNING id INTO v_tenant_cascade;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'orphan_setup', 'Orphan setup');
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'Orphan lead', 'orphan_setup') RETURNING id INTO v_orphan_lead;
  PERFORM set_config('aios.allow_pipeline_stage_with_leads', '1', true);
  UPDATE public.lead_pipeline_stages
  SET is_active = false
  WHERE tenant_id = v_tenant_a AND stage_key = 'orphan_setup';
  PERFORM set_config('aios.allow_pipeline_stage_with_leads', '', true);

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_b, 'new', 'New');

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant_a, p_limit_per_stage => 50);
  IF NOT (v_result ? 'unassigned') THEN
    RAISE EXCEPTION 'tenant A orphan lead should appear in unassigned bucket';
  END IF;
  IF (v_result->'unassigned'->>'total_count')::bigint < 1 THEN
    RAISE EXCEPTION 'unassigned bucket should have a positive count';
  END IF;
  IF (v_result->'unassigned'->>'label') <> 'לא משויך' THEN
    RAISE EXCEPTION 'unassigned bucket label should be Hebrew';
  END IF;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant_b, p_limit_per_stage => 50);
  IF v_result ? 'unassigned' THEN
    RAISE EXCEPTION 'tenant B should not expose tenant A orphans';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.leads (tenant_id, company_name, status)
    VALUES (v_tenant_a, 'Bad status', 'not_a_real_stage');
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'unknown stage_key insert should fail with check_violation';
  END IF;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_b, 'only_tenant_b', 'Only B');

  v_blocked := false;
  BEGIN
    INSERT INTO public.leads (tenant_id, company_name, status)
    VALUES (v_tenant_a, 'Cross tenant stage', 'only_tenant_b');
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'other tenant stage_key on insert should fail';
  END IF;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'valid_target', 'Valid');
  UPDATE public.leads SET status = 'valid_target' WHERE id = v_orphan_lead;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'custom_guard', 'Custom') RETURNING id INTO v_stage_a;
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'On guarded stage', 'custom_guard');

  v_blocked := false;
  BEGIN
    DELETE FROM public.lead_pipeline_stages WHERE id = v_stage_a;
  EXCEPTION WHEN foreign_key_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'deleting stage with active lead should still fail with 23503';
  END IF;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_cascade, 'cascade_stage', 'Cascade');
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_cascade, 'Cascade lead', 'cascade_stage');
  DELETE FROM public.tenants WHERE id = v_tenant_cascade;

  SELECT COUNT(*) INTO v_count FROM public.lead_pipeline_stages WHERE tenant_id = v_tenant_cascade;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'tenant cascade delete should remove pipeline stages';
  END IF;
END;
$test$;

SELECT 'lead_pipeline_orphans_and_status_guard passed';

ROLLBACK;