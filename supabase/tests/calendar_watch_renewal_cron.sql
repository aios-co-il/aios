-- Calendar watch renewal cron (20261229110500_calendar_watch_renewal_cron):
-- runs the migration file itself (\ir) with the Vault secrets in place and
-- expects one hourly job that calls cron-renew-calendar-watches with the
-- service_role_key read from Vault; a second run adds no job. Rolled back.
-- Skipped where pg_cron or Vault is not installed.
BEGIN;

DO $setup$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'calendar watch cron test: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url') THEN
    PERFORM vault.create_secret('https://qa.example.test', 'project_url');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'service_role_key') THEN
    PERFORM vault.create_secret('qa-service-role-key', 'service_role_key');
  END IF;
END;
$setup$;

\ir ../migrations/20261229110500_calendar_watch_renewal_cron.sql
\ir ../migrations/20261229110500_calendar_watch_renewal_cron.sql

DO $test$
DECLARE
  jobs int;
  renewal record;
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN;
  END IF;

  SELECT count(*) INTO jobs FROM cron.job
  WHERE command ~ '/functions/v1/cron-renew-calendar-watches([^A-Za-z0-9_-]|$)';
  IF jobs <> 1 THEN
    RAISE EXCEPTION 'calendar watch cron: expected one job, found %', jobs;
  END IF;

  SELECT schedule, command, active INTO renewal FROM cron.job
  WHERE jobname = 'cron-renew-calendar-watches';
  IF renewal.schedule IS DISTINCT FROM '35 * * * *' OR NOT renewal.active THEN
    RAISE EXCEPTION 'calendar watch cron: unexpected schedule % (active %)', renewal.schedule, renewal.active;
  END IF;
  IF renewal.command !~ 'vault\.decrypted_secrets WHERE name = ''service_role_key''' THEN
    RAISE EXCEPTION 'calendar watch cron: the key is not read from Vault: %', renewal.command;
  END IF;

  -- The command plans.
  EXECUTE 'EXPLAIN ' || rtrim(btrim(renewal.command), ';');
END;
$test$;

ROLLBACK;
