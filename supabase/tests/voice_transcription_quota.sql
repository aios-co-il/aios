-- Org-key dictation quota (claim_voice_transcription), with synthetic users only; every write rolls back.
BEGIN;
CREATE TEMP TABLE voice_quota_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  member uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  tenant_a uuid;
  tenant_b uuid;
  counted integer;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (member, 'qa-voice-quota-member-' || member || '@example.invalid'),
    (outsider, 'qa-voice-quota-outsider-' || outsider || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK voice quota A', 'qa-voice-quota-a-' || gen_random_uuid()) RETURNING id INTO tenant_a;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK voice quota B', 'qa-voice-quota-b-' || gen_random_uuid()) RETURNING id INTO tenant_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role, created_at) VALUES
    (tenant_a, member, 'member', now() - interval '1 day'),
    (tenant_b, member, 'member', now());

  INSERT INTO voice_quota_results VALUES
    ('a user with no tenant is refused', public.claim_voice_transcription(outsider, 5) = 'no_tenant'),
    ('first claim passes', public.claim_voice_transcription(member, 2) = 'ok'),
    ('second claim passes', public.claim_voice_transcription(member, 2) = 'ok'),
    ('third claim hits the limit', public.claim_voice_transcription(member, 2) = 'limit');

  SELECT request_count INTO counted FROM public.voice_transcription_usage
    WHERE user_id = member AND tenant_id = tenant_a;
  INSERT INTO voice_quota_results VALUES
    ('usage is recorded under the oldest membership, without the refused claim', counted = 2);

  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (member, tenant_b);
  INSERT INTO voice_quota_results VALUES
    ('switching tenant does not reset the quota', public.claim_voice_transcription(member, 2) = 'limit');

  DELETE FROM public.voice_transcription_usage WHERE user_id = member;
  PERFORM public.claim_voice_transcription(member, 2);
  INSERT INTO voice_quota_results VALUES
    ('the active tenant is recorded first', EXISTS (
      SELECT 1 FROM public.voice_transcription_usage WHERE user_id = member AND tenant_id = tenant_b));
END;
$test$;

INSERT INTO voice_quota_results VALUES
  ('authenticated cannot call the claim', NOT has_function_privilege('authenticated', 'public.claim_voice_transcription(uuid, integer)', 'EXECUTE')),
  ('anon cannot call the claim', NOT has_function_privilege('anon', 'public.claim_voice_transcription(uuid, integer)', 'EXECUTE')),
  ('authenticated cannot read usage', NOT has_table_privilege('authenticated', 'public.voice_transcription_usage', 'SELECT'));

DO $check$
DECLARE failed text;
BEGIN
  SELECT string_agg(test, ', ') INTO failed FROM voice_quota_results WHERE NOT passed;
  IF failed IS NOT NULL THEN
    RAISE EXCEPTION 'voice transcription quota tests failed: %', failed;
  END IF;
END;
$check$;

SELECT * FROM voice_quota_results;
ROLLBACK;
