-- aios#1769: a replaced meeting summary is kept; synthetic rows only, every write rolls back.
BEGIN;
CREATE TEMP TABLE summary_version_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid; recording uuid; kept int;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK summary versions', 'qa-summary-versions-' || gen_random_uuid()) RETURNING id INTO tenant;
  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, source)
    VALUES (tenant, 'qa-meeting', 'manual') RETURNING id INTO recording;

  UPDATE public.zoom_recordings SET summary_md = 'first', summary_model = 'model-a' WHERE id = recording;
  SELECT count(*) INTO kept FROM public.zoom_recording_summary_versions WHERE recording_id = recording;
  INSERT INTO summary_version_results VALUES ('the first summary archives nothing', kept = 0);

  UPDATE public.zoom_recordings SET summary_md = 'second', summary_model = 'model-b' WHERE id = recording;
  INSERT INTO summary_version_results SELECT 'a replaced summary is kept with its model',
    EXISTS (SELECT 1 FROM public.zoom_recording_summary_versions
      WHERE recording_id = recording AND tenant_id = tenant AND summary_md = 'first' AND summary_model = 'model-a');

  UPDATE public.zoom_recordings SET summary_short = 'short' WHERE id = recording;
  SELECT count(*) INTO kept FROM public.zoom_recording_summary_versions WHERE recording_id = recording;
  INSERT INTO summary_version_results VALUES ('an update that keeps the summary archives nothing', kept = 1);
END;
$test$;

INSERT INTO summary_version_results SELECT 'signed-in users cannot write summary versions',
  NOT has_table_privilege('authenticated', 'public.zoom_recording_summary_versions', 'INSERT');
INSERT INTO summary_version_results SELECT 'signed-in users cannot truncate summary versions',
  NOT has_table_privilege('authenticated', 'public.zoom_recording_summary_versions', 'TRUNCATE');

INSERT INTO summary_version_results SELECT 'the archive function is closed to callers',
  NOT has_function_privilege('authenticated', 'public.archive_replaced_recording_summary()', 'EXECUTE');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM summary_version_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Summary versions regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM summary_version_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
