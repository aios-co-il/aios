-- Meta ads sync crons service role (20261212004000_fb_ads_sync_crons_service_role):
-- runs the migration file itself (\ir) against synthetic cron jobs and expects
-- the cron-sync-facebook-insights and cron-sync-facebook-ecommerce jobs, whose
-- commands carry an inline anon JWT, to send the Vault service_role_key
-- instead, with their id, name, schedule, body and timeout kept and no key in
-- their commands; a job without a timeout gets pg_net's 5000; jobs for other
-- functions stay untouched, and a second run changes nothing. Rolled back.
-- Skipped where pg_cron or Vault is not installed.
BEGIN;

DO $setup$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'fb ads sync service role test: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url') THEN
    PERFORM vault.create_secret('https://qa.example.test', 'project_url');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'service_role_key') THEN
    PERFORM vault.create_secret('qa-service-role-key', 'service_role_key');
  END IF;

  PERFORM cron.schedule(
    'qa-rollback-fb-insights-anon',
    '0 5,8 * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/cron-sync-facebook-insights', headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{}'::jsonb, timeout_milliseconds:=150000) as request_id;$$
  );
  PERFORM cron.schedule(
    'qa-rollback-fb-ecommerce-anon',
    '5 5,8 * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/cron-sync-facebook-ecommerce', headers:='{"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{"batch_offset": 0}'::jsonb) as request_id;$$
  );
  PERFORM cron.schedule(
    'qa-rollback-other-function',
    '*/10 * * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/cron-sync-facebook-insights-report', headers:='{"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{}'::jsonb);$$
  );
  PERFORM cron.schedule(
    'qa-rollback-google-ads',
    '10 5,8 * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/cron-sync-google-ads', headers:='{"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{}'::jsonb);$$
  );

  CREATE TEMP TABLE qa_ads_job_before ON COMMIT DROP AS
  SELECT jobid, jobname, schedule, command FROM cron.job WHERE jobname LIKE 'qa-rollback-%';
END;
$setup$;

\ir ../migrations/20261212004000_fb_ads_sync_crons_service_role.sql

DO $test$
DECLARE
  expected record;
  now_job record;
  before_job record;
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN;
  END IF;

  FOR expected IN
    SELECT * FROM (VALUES
      ('qa-rollback-fb-insights-anon', 'cron-sync-facebook-insights', $b$'{}'::jsonb$b$, '150000'),
      ('qa-rollback-fb-ecommerce-anon', 'cron-sync-facebook-ecommerce', $b$'{"batch_offset": 0}'::jsonb$b$, '5000')
    ) AS jobs (jobname, fn, body, timeout_ms)
  LOOP
    SELECT jobid, schedule, command INTO now_job FROM cron.job WHERE jobname = expected.jobname;
    SELECT jobid, schedule INTO before_job FROM qa_ads_job_before WHERE jobname = expected.jobname;

    IF now_job.jobid IS DISTINCT FROM before_job.jobid OR now_job.schedule IS DISTINCT FROM before_job.schedule THEN
      RAISE EXCEPTION 'fb ads sync service role: % id or schedule changed (% %)', expected.jobname, now_job.jobid, now_job.schedule;
    END IF;
    IF now_job.command ~ 'eyJ' THEN
      RAISE EXCEPTION 'fb ads sync service role: % still carries a JWT: %', expected.jobname, now_job.command;
    END IF;
    IF now_job.command !~ 'vault\.decrypted_secrets WHERE name = ''service_role_key'''
       OR strpos(now_job.command, '''/functions/v1/' || expected.fn || '''') = 0
       OR strpos(now_job.command, 'body := ' || expected.body || ',') = 0
       OR strpos(now_job.command, 'timeout_milliseconds := ' || expected.timeout_ms) = 0 THEN
      RAISE EXCEPTION 'fb ads sync service role: unexpected command for %: %', expected.jobname, now_job.command;
    END IF;

    -- The new command still plans.
    EXECUTE 'EXPLAIN ' || rtrim(btrim(now_job.command), ';');
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM cron.job j JOIN qa_ads_job_before b USING (jobname)
    WHERE j.jobname IN ('qa-rollback-other-function', 'qa-rollback-google-ads')
      AND j.command IS DISTINCT FROM b.command
  ) THEN
    RAISE EXCEPTION 'fb ads sync service role: another function''s job changed';
  END IF;

  CREATE TEMP TABLE qa_ads_job_after ON COMMIT DROP AS
  SELECT jobname, command FROM cron.job WHERE jobname LIKE 'qa-rollback-%';
END;
$test$;

-- A second run leaves the jobs as they are.
\ir ../migrations/20261212004000_fb_ads_sync_crons_service_role.sql

DO $rerun$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM cron.job j JOIN qa_ads_job_after a USING (jobname)
    WHERE j.command IS DISTINCT FROM a.command
  ) THEN
    RAISE EXCEPTION 'fb ads sync service role: second run changed a job';
  END IF;
END;
$rerun$;

ROLLBACK;
