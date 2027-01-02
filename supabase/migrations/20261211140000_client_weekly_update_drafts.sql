-- Weekly client update drafts (agency pilot, item 3). A client opts in with
-- clients.weekly_update_enabled; every Sunday morning client-weekly-update-drafts
-- queues one update per opted-in client in agent_approval_queue. Nothing is sent
-- until a person approves the row.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS weekly_update_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.clients.weekly_update_enabled IS
  'Carmen drafts a weekly update to the client''s WhatsApp group every Sunday (client-weekly-update-drafts) and queues it for approval. Off by default.';

-- Sunday 05:00 UTC (07:00 or 08:00 in Israel). Skips with a NOTICE when pg_cron,
-- Vault or the project_url / service_role_key secrets are missing.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'client-weekly-update-drafts cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'client-weekly-update-drafts') THEN
    RAISE NOTICE 'client-weekly-update-drafts cron: job already exists, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'client-weekly-update-drafts cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'client-weekly-update-drafts',
    '0 5 * * 0',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/client-weekly-update-drafts',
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
