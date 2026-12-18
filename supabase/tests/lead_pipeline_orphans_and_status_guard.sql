-- Orphan kanban bucket, status validation, stage-delete lock (#1692 follow-up).
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_tenant_cascade uuid;
  v_tenant_bypass uuid;
  v_owner uuid := gen_random_uuid();
  v_agency uuid;
  v_stage_a uuid;
  v_orphan_lead uuid;
  v_result jsonb;
  v_blocked boolean;
  v_count bigint;
  v_sqlstate text;
  v_stage_bypass uuid;
  v_orphan_key text := public.lead_pipeline_kanban_orphan_stage_key();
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

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant_a, p_limit_per_stage => 50);
  IF NOT (v_result ? v_orphan_key) THEN
    RAISE EXCEPTION 'tenant A orphan lead should appear in orphan kanban bucket';
  END IF;
  IF (v_result->v_orphan_key->>'total_count')::bigint < 1 THEN
    RAISE EXCEPTION 'orphan bucket should have a positive count';
  END IF;
  IF (v_result->v_orphan_key->>'label') <> 'לא משויך' THEN
    RAISE EXCEPTION 'orphan bucket label should be Hebrew';
  END IF;

  v_result := public.get_leads_by_stages(p_tenant_id => v_tenant_b, p_limit_per_stage => 50);
  IF v_result ? v_orphan_key THEN
    RAISE EXCEPTION 'tenant B should not expose tenant A orphans';
  END IF;

  -- Inserts are never rejected over status (David 2026-12-18). Tenant A has no
  -- active stage here, so the unknown status is kept with a warning.
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'Bad status', 'not_a_real_stage');
  IF NOT EXISTS (SELECT 1 FROM public.leads WHERE tenant_id = v_tenant_a AND company_name = 'Bad status') THEN
    RAISE EXCEPTION 'unknown stage_key insert must not be rejected';
  END IF;
  DELETE FROM public.leads WHERE tenant_id = v_tenant_a AND company_name = 'Bad status';

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_b, 'only_tenant_b', 'Only B');

  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'Cross tenant stage', 'only_tenant_b');
  DELETE FROM public.leads WHERE tenant_id = v_tenant_a AND company_name = 'Cross tenant stage';

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'valid_target', 'Valid');
  UPDATE public.leads SET status = 'valid_target' WHERE id = v_orphan_lead;

  -- With an active stage, a bad status on insert falls back to the first active stage.
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'Fallback status', 'not_a_real_stage');
  IF (SELECT status FROM public.leads WHERE tenant_id = v_tenant_a AND company_name = 'Fallback status') <> 'valid_target' THEN
    RAISE EXCEPTION 'bad status on insert should fall back to the first active stage';
  END IF;
  DELETE FROM public.leads WHERE tenant_id = v_tenant_a AND company_name = 'Fallback status';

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

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK bypass', 'qa-bypass-' || v_tag) RETURNING id INTO v_tenant_bypass;
  INSERT INTO auth.users (id, email)
  VALUES (v_owner, 'qa-bypass-' || v_tag || '@example.invalid');
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant_bypass, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  VALUES (v_owner, 'owner', v_tenant_bypass);
  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_tenant_bypass, 'QA bypass agency') RETURNING id INTO v_agency;
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_bypass, 'valid_bypass', 'Valid');

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- Inserts are never rejected over status: the bogus status falls back to the tenant's first active stage.
  INSERT INTO public.leads (agency_id, company_name, status)
  VALUES (v_agency, 'Bypass insert', 'bogus_status');
  IF (SELECT status FROM public.leads WHERE agency_id = v_agency AND company_name = 'Bypass insert') <> 'valid_bypass' THEN
    RAISE EXCEPTION 'owner insert without tenant_id and bogus status must fall back to the first active stage';
  END IF;

  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_bypass, 'Update bypass', 'valid_bypass') RETURNING id INTO v_orphan_lead;

  v_blocked := false;
  BEGIN
    UPDATE public.leads
    SET tenant_id = NULL, status = 'bogus_status'
    WHERE id = v_orphan_lead;
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'update with null tenant_id and bogus status must fail';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  v_blocked := false;
  BEGIN
    INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
    VALUES (v_tenant_a, v_orphan_key, 'Reserved');
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'reserved orphan stage key must be rejected on insert';
  END IF;

  SET LOCAL ROLE service_role;
  PERFORM set_config('aios.skip_lead_status_validation', '1', true);
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_bypass, 'Privileged skip', 'bogus_status');
  DELETE FROM public.leads
  WHERE tenant_id = v_tenant_bypass AND company_name = 'Privileged skip';
  PERFORM set_config('aios.skip_lead_status_validation', '', true);
  RESET ROLE;

  -- The skip flag must not let an authenticated session keep a bogus status: the insert is
  -- either refused (RLS) or stored with the fallback stage, never with 'bogus_status'.
  BEGIN
    PERFORM set_config('request.jwt.claims',
      '{"sub":"00000000-0000-0000-0000-000000000001","role":"service_role"}'::text, true);
    PERFORM set_config('aios.skip_lead_status_validation', '1', true);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.leads (tenant_id, company_name, status)
    VALUES (v_tenant_bypass, 'Non-privileged skip', 'bogus_status');
  EXCEPTION
    WHEN OTHERS THEN
      NULL;
  END;
  RESET ROLE;
  PERFORM set_config('aios.skip_lead_status_validation', '', true);
  PERFORM set_config('request.jwt.claims', '', true);
  IF EXISTS (SELECT 1 FROM public.leads WHERE tenant_id = v_tenant_bypass AND status = 'bogus_status') THEN
    RAISE EXCEPTION 'skip_lead_status_validation must not apply to authenticated role';
  END IF;

  INSERT INTO auth.users (id, email)
  VALUES (
    '00000000-0000-0000-0000-000000000001'::uuid,
    'qa-jwt-spoof-' || v_tag || '@example.invalid'
  );
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (
    v_tenant_bypass,
    '00000000-0000-0000-0000-000000000001'::uuid,
    'owner'
  );
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  VALUES (
    '00000000-0000-0000-0000-000000000001'::uuid,
    'owner',
    v_tenant_bypass
  );

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_bypass, 'stage_bypass_guard', 'Guarded') RETURNING id INTO v_stage_bypass;
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_bypass, 'Stage guard lead', 'stage_bypass_guard');

  v_blocked := false;
  BEGIN
    PERFORM set_config('request.jwt.claims',
      '{"sub":"00000000-0000-0000-0000-000000000001","role":"service_role"}'::text, true);
    PERFORM set_config('aios.allow_pipeline_stage_with_leads', '1', true);
    SET LOCAL ROLE authenticated;
    UPDATE public.lead_pipeline_stages
    SET is_active = false
    WHERE id = v_stage_bypass;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count < 1 THEN
      RAISE EXCEPTION 'authenticated allow_pipeline test did not update stage row';
    END IF;
  EXCEPTION
    WHEN SQLSTATE '23503' THEN
      v_blocked := true;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
      RAISE EXCEPTION 'authenticated allow_pipeline_stage_with_leads expected 23503, got %', v_sqlstate;
  END;
  RESET ROLE;
  PERFORM set_config('aios.allow_pipeline_stage_with_leads', '', true);
  PERFORM set_config('request.jwt.claims', '', true);
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'allow_pipeline_stage_with_leads must not apply to authenticated role';
  END IF;

  SET LOCAL ROLE service_role;
  PERFORM set_config('aios.skip_lead_status_validation', '1', true);
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_bypass, 'Service role skip', 'bogus_status');
  DELETE FROM public.leads
  WHERE tenant_id = v_tenant_bypass AND company_name = 'Service role skip';
  PERFORM set_config('aios.skip_lead_status_validation', '', true);
  RESET ROLE;
END;
$test$;

SELECT 'lead_pipeline_orphans_and_status_guard passed';

ROLLBACK;