-- Project reply watchdog: a private WhatsApp message a Claude project took but never answered
-- (its session is out of weekly credit, or stuck) goes to the route's Grok after 10 minutes,
-- and the owner hears why once per outage (project-reply-watchdog).
--
-- carmen_project_requests.watch: what the watchdog needs to resend the message, set only on
-- a private WhatsApp request ({text, integration_id}); the watchdog clears it once the request
-- is answered, taken over, or an hour old, so the text is not kept. No RLS or grant change:
-- the table stays service-role only. Safe to re-run.
ALTER TABLE public.carmen_project_requests
  ADD COLUMN IF NOT EXISTS watch jsonb;

COMMENT ON COLUMN public.carmen_project_requests.watch IS
  'Private WhatsApp request the reply watchdog may resend to Grok: {text, integration_id}. Cleared within the hour.';

CREATE INDEX IF NOT EXISTS carmen_project_requests_watch_idx
  ON public.carmen_project_requests (created_at)
  WHERE watch IS NOT NULL;

-- Every 2 minutes. Skips with a NOTICE when pg_cron, Vault or the project_url /
-- service_role_key secrets are missing, or when a job already calls the function.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'project-reply-watchdog cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'project-reply-watchdog'
       OR command ~ '/functions/v1/project-reply-watchdog([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'project-reply-watchdog cron: a job already calls the function, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'project-reply-watchdog cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'project-reply-watchdog',
    '*/2 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/project-reply-watchdog',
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
