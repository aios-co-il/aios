-- Every 5 minutes: scheduled-report-worker sends the due report schedules.
-- The function has been deployed since the move to this project, but no cron
-- called it, so no schedule (from the table's schedule dialog, or Claude's
-- create_report_schedule / send_report_now) was ever sent. A run reads at most
-- 25 due, enabled schedules, claims each one, and advances its cadence even
-- when the send fails, so nothing is resent. Skips with a NOTICE when pg_cron,
-- Vault or the project_url / service_role_key secrets are missing, or when a
-- job already calls the function.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'scheduled-report-worker cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'scheduled-report-worker'
       OR command ~ '/functions/v1/scheduled-report-worker([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'scheduled-report-worker cron: a job already calls the worker, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'scheduled-report-worker cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'scheduled-report-worker',
    '*/5 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/scheduled-report-worker',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
    $cron$
  );
END;
$$;
