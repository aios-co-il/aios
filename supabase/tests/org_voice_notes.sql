-- The daily number of voice notes an org gets (claim_org_voice_note), with synthetic orgs only; every write rolls back.
BEGIN;
CREATE TEMP TABLE org_voice_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant_a uuid;
  tenant_b uuid;
  counted integer;
  refused boolean := false;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK org voice A', 'qa-org-voice-a-' || gen_random_uuid()) RETURNING id INTO tenant_a;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK org voice B', 'qa-org-voice-b-' || gen_random_uuid()) RETURNING id INTO tenant_b;

  INSERT INTO org_voice_results VALUES
    ('first note passes', public.claim_org_voice_note(tenant_a, 2)),
    ('second note passes', public.claim_org_voice_note(tenant_a, 2)),
    ('third note is over the limit', NOT public.claim_org_voice_note(tenant_a, 2)),
    ('another org has its own count', public.claim_org_voice_note(tenant_b, 2));

  SELECT note_count INTO counted FROM public.org_voice_note_usage WHERE tenant_id = tenant_a;
  INSERT INTO org_voice_results VALUES ('a refused note is not counted', counted = 2);

  UPDATE public.org_voice_note_usage SET usage_date = usage_date - 1 WHERE tenant_id = tenant_a;
  INSERT INTO org_voice_results VALUES
    ('a new day starts again', public.claim_org_voice_note(tenant_a, 2));

  BEGIN
    PERFORM public.claim_org_voice_note(tenant_a, 0);
  EXCEPTION WHEN raise_exception THEN
    refused := true;
  END;
  INSERT INTO org_voice_results VALUES ('a limit under one is refused', refused);
END;
$test$;

INSERT INTO org_voice_results VALUES
  ('authenticated cannot call the claim', NOT has_function_privilege('authenticated', 'public.claim_org_voice_note(uuid, integer)', 'EXECUTE')),
  ('anon cannot call the claim', NOT has_function_privilege('anon', 'public.claim_org_voice_note(uuid, integer)', 'EXECUTE')),
  ('authenticated cannot read usage', NOT has_table_privilege('authenticated', 'public.org_voice_note_usage', 'SELECT')),
  ('anon cannot read usage', NOT has_table_privilege('anon', 'public.org_voice_note_usage', 'SELECT'));

DO $check$
DECLARE failed text;
BEGIN
  SELECT string_agg(test, ', ') INTO failed FROM org_voice_results WHERE passed IS NOT TRUE;
  IF failed IS NOT NULL THEN
    RAISE EXCEPTION 'org voice note tests failed: %', failed;
  END IF;
END;
$check$;

SELECT * FROM org_voice_results;
ROLLBACK;
