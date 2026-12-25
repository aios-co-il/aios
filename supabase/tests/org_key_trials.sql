-- An org's key trial (claim_org_key_trial), with synthetic orgs and users only; every write rolls back.
BEGIN;
CREATE TEMP TABLE key_trial_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  member uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  on_trial uuid;
  no_trial uuid;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (member, 'qa-key-trial-member-' || member || '@example.invalid'),
    (outsider, 'qa-key-trial-outsider-' || outsider || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK key trial', 'qa-key-trial-a-' || gen_random_uuid()) RETURNING id INTO on_trial;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK no trial', 'qa-key-trial-b-' || gen_random_uuid()) RETURNING id INTO no_trial;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (on_trial, member, 'member'),
    (no_trial, member, 'member'),
    (no_trial, outsider, 'member');
  INSERT INTO public.org_key_trials (tenant_id, expires_at, chats_per_day, calls_per_day)
    VALUES (on_trial, now() + interval '1 day', 2, 0);

  INSERT INTO key_trial_results VALUES
    ('a member of the org gets the trial', public.claim_org_key_trial(member, 'chat', on_trial) = on_trial),
    ('the second use passes', public.claim_org_key_trial(member, 'chat', on_trial) = on_trial),
    ('the daily limit stops the third', public.claim_org_key_trial(member, 'chat', on_trial) IS NULL),
    ('a limit of zero closes that use', public.claim_org_key_trial(member, 'call', on_trial) IS NULL),
    ('each use has its own limit', public.claim_org_key_trial(member, 'speech', on_trial) = on_trial),
    ('an org without a trial gets nothing', public.claim_org_key_trial(member, 'speech', no_trial) IS NULL),
    ('a user of another org gets nothing', public.claim_org_key_trial(outsider, 'speech', on_trial) IS NULL),
    ('no active org gets nothing', public.claim_org_key_trial(outsider, 'speech') IS NULL);

  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (member, on_trial)
    ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;
  INSERT INTO key_trial_results VALUES
    ('without an org the active one is used', public.claim_org_key_trial(member, 'speech') = on_trial);

  INSERT INTO key_trial_results VALUES
    ('refused uses are not counted', (
      SELECT use_count FROM public.org_key_trial_usage
      WHERE tenant_id = on_trial AND use_kind = 'chat') = 2);

  UPDATE public.org_key_trials SET expires_at = now() WHERE tenant_id = on_trial;
  INSERT INTO key_trial_results VALUES
    ('an ended trial gives nothing', public.claim_org_key_trial(member, 'speech', on_trial) IS NULL);
END;
$test$;

INSERT INTO key_trial_results VALUES
  ('authenticated cannot call the claim', NOT has_function_privilege('authenticated', 'public.claim_org_key_trial(uuid, text, uuid)', 'EXECUTE')),
  ('anon cannot call the claim', NOT has_function_privilege('anon', 'public.claim_org_key_trial(uuid, text, uuid)', 'EXECUTE')),
  ('authenticated cannot read trials', NOT has_table_privilege('authenticated', 'public.org_key_trials', 'SELECT')),
  ('authenticated cannot change trials', NOT has_table_privilege('authenticated', 'public.org_key_trials', 'INSERT, UPDATE, DELETE')),
  ('authenticated cannot read usage', NOT has_table_privilege('authenticated', 'public.org_key_trial_usage', 'SELECT'));

DO $check$
DECLARE failed text;
BEGIN
  SELECT string_agg(test, ', ') INTO failed FROM key_trial_results WHERE passed IS NOT TRUE;
  IF failed IS NOT NULL THEN
    RAISE EXCEPTION 'org key trial tests failed: %', failed;
  END IF;
END;
$check$;

SELECT * FROM key_trial_results;
ROLLBACK;
