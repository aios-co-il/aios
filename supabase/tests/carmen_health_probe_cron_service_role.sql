-- Health probe service role (20261211130000_carmen_health_probe_cron_service_role):
-- runs the migration file itself (\ir) against synthetic cron jobs and expects
-- the carmen-health-probe job, whose command carries an inline anon JWT, to send
-- the Vault service_role_key instead, with its id, name and schedule kept and no
-- key in its command; a job for another function stays untouched, and a second
-- run changes nothing. Rolled back. Skipped where pg_cron or Vault is not installed.
BEGIN;

DO $setup$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'health probe service role test: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url') THEN
    PERFORM vault.create_secret('https://qa.example.test', 'project_url');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'service_role_key') THEN
    PERFORM vault.create_secret('qa-service-role-key', 'service_role_key');
  END IF;

  PERFORM cron.schedule(
    'qa-rollback-health-probe-anon',
    '*/10 * * * *',
    $$select net.http_post(timeout_milliseconds := 60000, url:='https://qa.example.test/functions/v1/carmen-health-probe', headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{}'::jsonb) as request_id;$$
  );
  PERFORM cron.schedule(
    'qa-rollback-other-function',
    '*/10 * * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/carmen-health-probe-report', headers:='{"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.qa"}'::jsonb, body:='{}'::jsonb);$$
  );

  CREATE TEMP TABLE qa_probe_job_before ON COMMIT DROP AS
  SELECT jobid, jobname, schedule, command FROM cron.job WHERE jobname LIKE 'qa-rollback-%';
END;
$setup$;

\ir ../migrations/20261211130000_carmen_health_probe_cron_service_role.sql

DO $test$
DECLARE
  probe record;
  other record;
  before_probe record;
  before_other record;
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN;
  END IF;

  SELECT jobid, schedule, command INTO probe FROM cron.job WHERE jobname = 'qa-rollback-health-probe-anon';
  SELECT jobid, schedule, command INTO before_probe FROM qa_probe_job_before WHERE jobname = 'qa-rollback-health-probe-anon';
  SELECT command INTO other FROM cron.job WHERE jobname = 'qa-rollback-other-function';
  SELECT command INTO before_other FROM qa_probe_job_before WHERE jobname = 'qa-rollback-other-function';

  IF probe.jobid IS DISTINCT FROM before_probe.jobid OR probe.schedule IS DISTINCT FROM before_probe.schedule THEN
    RAISE EXCEPTION 'health probe service role: job id or schedule changed (% %)', probe.jobid, probe.schedule;
  END IF;
  IF probe.command ~ 'eyJ' THEN
    RAISE EXCEPTION 'health probe service role: command still carries a JWT: %', probe.command;
  END IF;
  IF probe.command !~ 'vault\.decrypted_secrets WHERE name = ''service_role_key'''
     OR probe.command !~ '/functions/v1/carmen-health-probe'
     OR probe.command !~ 'timeout_milliseconds := 60000' THEN
    RAISE EXCEPTION 'health probe service role: unexpected command %', probe.command;
  END IF;
  IF other.command IS DISTINCT FROM before_other.command THEN
    RAISE EXCEPTION 'health probe service role: another function''s job changed to %', other.command;
  END IF;

  -- The new command still plans.
  EXECUTE 'EXPLAIN ' || rtrim(btrim(probe.command), ';');

  CREATE TEMP TABLE qa_probe_job_after ON COMMIT DROP AS
  SELECT command FROM cron.job WHERE jobname = 'qa-rollback-health-probe-anon';
END;
$test$;

-- A second run leaves the job as it is.
\ir ../migrations/20261211130000_carmen_health_probe_cron_service_role.sql

DO $rerun$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN;
  END IF;
  IF (SELECT command FROM cron.job WHERE jobname = 'qa-rollback-health-probe-anon')
     IS DISTINCT FROM (SELECT command FROM qa_probe_job_after) THEN
    RAISE EXCEPTION 'health probe service role: second run changed the job';
  END IF;
END;
$rerun$;

ROLLBACK;
