-- marketing_runs takes a report_shot without a work item or stage, and every
-- Video Studio kind still needs both. Synthetic rows only; everything rolls back.
BEGIN;
CREATE TEMP TABLE report_shot_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid;
  message text;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK report shot', 'qa-report-shot-' || gen_random_uuid()) RETURNING id INTO tenant;

  INSERT INTO public.marketing_runs (tenant_id, kind, status, input)
    VALUES (tenant, 'report_shot', 'queued', '{"share_url":"https://aios.co.il/shared/table/qa-token-1"}');
  INSERT INTO report_shot_results VALUES ('report_shot needs no item or stage', true);

  BEGIN
    INSERT INTO public.marketing_runs (tenant_id, kind, status) VALUES (tenant, 'clip', 'queued');
    INSERT INTO report_shot_results VALUES ('a clip without item or stage is refused', false);
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS message = CONSTRAINT_NAME;
    INSERT INTO report_shot_results VALUES ('a clip without item or stage is refused', message = 'marketing_runs_item_stage_required');
  END;

  BEGIN
    INSERT INTO public.marketing_runs (tenant_id, kind, status, item_id, stage_id)
      VALUES (tenant, 'not_a_kind', 'queued', gen_random_uuid(), gen_random_uuid());
    INSERT INTO report_shot_results VALUES ('an unknown kind is refused', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO report_shot_results VALUES ('an unknown kind is refused', true);
  END;
END;
$test$;

INSERT INTO report_shot_results SELECT 'report-shots bucket is private',
  EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'report-shots' AND NOT public);

DO $$ BEGIN IF EXISTS (SELECT 1 FROM report_shot_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'report shot regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM report_shot_results r WHERE passed IS NOT TRUE);
END IF; END $$;
SELECT * FROM report_shot_results;
ROLLBACK;
