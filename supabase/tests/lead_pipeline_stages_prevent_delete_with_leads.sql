-- Pipeline stage deletion/deactivation guard
-- (20261215123000_prevent_delete_pipeline_stage_with_leads): deleting or
-- deactivating a stage with active leads raises 23503; another tenant's leads
-- with the same stage_key do not block deletion; archived leads do not block
-- deletion; moving active leads off the stage allows deletion; deleting a whole
-- tenant (ON DELETE CASCADE) succeeds even with active leads on its stages.
-- Synthetic tenants, stages, and leads in one rolled-back transaction.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_tenant_cascade uuid;
  v_stage_a uuid;
  v_stage_b uuid;
  v_stage_archived uuid;
  v_active_lead uuid;
  v_blocked boolean;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK stage guard A', 'qa-stage-guard-a-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK stage guard B', 'qa-stage-guard-b-' || v_tag) RETURNING id INTO v_tenant_b;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK stage guard cascade', 'qa-stage-guard-c-' || v_tag) RETURNING id INTO v_tenant_cascade;

  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'custom_guard', 'Custom A') RETURNING id INTO v_stage_a;
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'contacted', 'Contacted') ON CONFLICT (tenant_id, stage_key) DO NOTHING;
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_a, 'custom_archived', 'Archived Only') RETURNING id INTO v_stage_archived;
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_b, 'custom_guard', 'Custom B') RETURNING id INTO v_stage_b;

  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_a, 'QA Active Lead', 'custom_guard') RETURNING id INTO v_active_lead;
  INSERT INTO public.leads (tenant_id, company_name, status, archived_at)
  VALUES (v_tenant_a, 'QA Archived Lead', 'custom_archived', now());

  -- 1. Deleting a stage with an active lead must fail with 23503.
  v_blocked := false;
  BEGIN
    DELETE FROM public.lead_pipeline_stages WHERE id = v_stage_a;
  EXCEPTION WHEN foreign_key_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'deleting a stage with active leads should fail with foreign_key_violation (23503)';
  END IF;

  -- 2. Deactivating a stage with an active lead must fail with 23503.
  v_blocked := false;
  BEGIN
    UPDATE public.lead_pipeline_stages SET is_active = false WHERE id = v_stage_a;
  EXCEPTION WHEN foreign_key_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'deactivating a stage with active leads should fail with foreign_key_violation (23503)';
  END IF;

  -- 3. Tenant B's stage with the same stage_key has no leads and must delete cleanly.
  DELETE FROM public.lead_pipeline_stages WHERE id = v_stage_b;

  -- 4. A stage with only archived leads must delete cleanly.
  DELETE FROM public.lead_pipeline_stages WHERE id = v_stage_archived;

  -- 5. Moving the active lead to another stage allows deleting the stage.
  UPDATE public.leads SET status = 'contacted' WHERE id = v_active_lead;
  DELETE FROM public.lead_pipeline_stages WHERE id = v_stage_a;

  -- 6. Deleting a whole tenant (ON DELETE CASCADE) succeeds even when a stage has active leads.
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_tenant_cascade, 'custom_cascade', 'Custom Cascade');
  INSERT INTO public.leads (tenant_id, company_name, status)
  VALUES (v_tenant_cascade, 'QA Cascade Lead', 'custom_cascade');
  DELETE FROM public.tenants WHERE id = v_tenant_cascade;
END;
$test$;

SELECT 'Pipeline stage deletion guard passed';

ROLLBACK;
