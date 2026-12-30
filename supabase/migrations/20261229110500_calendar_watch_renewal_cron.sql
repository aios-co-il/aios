-- Hourly: cron-renew-calendar-watches renews the Google Calendar push channels
-- that end within 48 hours. Google ends each channel after about a week, and
-- no job called the function, so changes made in Google would stop reaching
-- AIOS when the channels end. Skips with a NOTICE when pg_cron, Vault or the
-- project_url / service_role_key secrets are missing, or when a job already
-- calls the function. Safe to re-run.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'cron-renew-calendar-watches cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'cron-renew-calendar-watches'
       OR command ~ '/functions/v1/cron-renew-calendar-watches([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'cron-renew-calendar-watches cron: a job already calls the function, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'cron-renew-calendar-watches cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'cron-renew-calendar-watches',
    '35 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/cron-renew-calendar-watches',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
      );
    $cron$
  );
END;
$$;
