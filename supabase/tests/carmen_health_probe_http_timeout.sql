-- Health probe timeout (20261210090000_carmen_health_probe_http_timeout,
-- aios#1679): runs the migration file itself (\ir) against synthetic cron jobs
-- and expects the carmen-health-probe job to wait 60 s with its schedule and
-- the rest of its command unchanged (literal URL and the Vault `project_url`
-- shape), a job that sets 5 s to get 60 s, one that sets 120 s to keep it, and
-- other functions' jobs untouched. Rolled back. Skipped where pg_cron is not installed.
BEGIN;

DO $setup$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'health probe timeout test: pg_cron not installed, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'qa-rollback-health-probe',
    '*/10 * * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/carmen-health-probe', headers:='{"Content-Type": "application/json"}'::jsonb, body:='{}'::jsonb) as request_id;$$
  );
  PERFORM cron.schedule(
    'qa-rollback-health-probe-5s',
    '5,15,25,35,45,55 * * * *',
    $$SELECT net.http_post(url := 'https://qa.example.test/functions/v1/carmen-health-probe', body := '{}'::jsonb, timeout_milliseconds := 5000);$$
  );
  PERFORM cron.schedule(
    'qa-rollback-health-probe-vault',
    '*/10 * * * *',
    $$SELECT NET.HTTP_POST(URL := rtrim((SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url'), '/') || '/functions/v1/carmen-health-probe', body := '{}'::jsonb);$$
  );
  PERFORM cron.schedule(
    'qa-rollback-health-probe-120s',
    '*/10 * * * *',
    $$SELECT net.http_post(url := 'https://qa.example.test/functions/v1/carmen-health-probe', timeout_milliseconds := 120000);$$
  );
  PERFORM cron.schedule(
    'qa-rollback-other-function',
    '*/10 * * * *',
    $$select net.http_post(url:='https://qa.example.test/functions/v1/carmen-health-probe-report', body:='{}'::jsonb);$$
  );
END;
$setup$;

\ir ../migrations/20261210090000_carmen_health_probe_http_timeout.sql

DO $test$
DECLARE
  expected record;
  actual record;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;

  FOR expected IN
    SELECT *
    FROM (VALUES
      ('qa-rollback-health-probe', '*/10 * * * *',
        $$select net.http_post(timeout_milliseconds := 60000, url:='https://qa.example.test/functions/v1/carmen-health-probe', headers:='{"Content-Type": "application/json"}'::jsonb, body:='{}'::jsonb) as request_id;$$),
      ('qa-rollback-health-probe-5s', '5,15,25,35,45,55 * * * *',
        $$SELECT net.http_post(url := 'https://qa.example.test/functions/v1/carmen-health-probe', body := '{}'::jsonb, timeout_milliseconds := 60000);$$),
      ('qa-rollback-health-probe-vault', '*/10 * * * *',
        $$SELECT net.http_post(timeout_milliseconds := 60000, URL := rtrim((SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url'), '/') || '/functions/v1/carmen-health-probe', body := '{}'::jsonb);$$),
      ('qa-rollback-health-probe-120s', '*/10 * * * *',
        $$SELECT net.http_post(url := 'https://qa.example.test/functions/v1/carmen-health-probe', timeout_milliseconds := 120000);$$),
      ('qa-rollback-other-function', '*/10 * * * *',
        $$select net.http_post(url:='https://qa.example.test/functions/v1/carmen-health-probe-report', body:='{}'::jsonb);$$)
    ) AS jobs (jobname, schedule, command)
  LOOP
    SELECT schedule, command INTO actual
    FROM cron.job
    WHERE jobname = expected.jobname;

    IF actual.schedule IS DISTINCT FROM expected.schedule THEN
      RAISE EXCEPTION 'health probe timeout: % runs at "%", expected "%"',
        expected.jobname, actual.schedule, expected.schedule;
    END IF;

    IF actual.command IS DISTINCT FROM expected.command THEN
      RAISE EXCEPTION 'health probe timeout: % command is %, expected %',
        expected.jobname, actual.command, expected.command;
    END IF;
  END LOOP;

  -- The rewritten commands still plan: named arguments in any order.
  EXECUTE 'EXPLAIN ' || rtrim(
    (SELECT command FROM cron.job WHERE jobname = 'qa-rollback-health-probe'), ';');
  EXECUTE 'EXPLAIN ' || rtrim(
    (SELECT command FROM cron.job WHERE jobname = 'qa-rollback-health-probe-vault'), ';');
END;
$test$;

ROLLBACK;
