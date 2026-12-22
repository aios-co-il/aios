-- The sales agent's timed messages (lead-agent-follow-ups): a follow-up an hour, a day and three
-- days after a first message nobody answered, and a reminder the day before a meeting. Both columns
-- are claims: a run moves the column before it sends, so no message goes out twice.
--
-- No RLS or grant change. The columns do not backfill: a lead written to before this migration can
-- get only a follow-up that is still on time. Safe to re-run.
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS agent_follow_up_step smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS agent_meeting_reminder_for date;

COMMENT ON COLUMN public.leads.agent_follow_up_step IS
  'The last timed follow-up (1 to 3) the sales agent is done with; 3 also once the lead answered. Set by lead-agent-follow-ups.';
COMMENT ON COLUMN public.leads.agent_meeting_reminder_for IS
  'The meeting_date the sales agent already reminded this lead of. Set by lead-agent-follow-ups.';

-- Each run reads the leads of one org whose meeting is tomorrow.
CREATE INDEX IF NOT EXISTS idx_leads_tenant_meeting_date
  ON public.leads (tenant_id, meeting_date)
  WHERE meeting_date IS NOT NULL;

-- Every 10 minutes. Skips with a NOTICE when pg_cron, Vault or the project_url /
-- service_role_key secrets are missing, or when a job already calls the function.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'lead-agent-follow-ups cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'lead-agent-follow-ups'
       OR command ~ '/functions/v1/lead-agent-follow-ups([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'lead-agent-follow-ups cron: a job already calls the function, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'lead-agent-follow-ups cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'lead-agent-follow-ups',
    '*/10 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/lead-agent-follow-ups',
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
