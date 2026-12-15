-- The carmen-health-probe cron job calls the probe with the service role key
-- from Vault, like the other crons, instead of the anon JWT written into its
-- command. The probe now refuses every caller but the service role (a run
-- writes health rows, calls paid provider canaries and can send the WhatsApp
-- digest), so with the anon key every run would get 401.
--
-- The job was created outside the migrations, so it is found by its function
-- URL and keeps its id, name and schedule; only the command is rebuilt. The new
-- command reads `project_url` and `service_role_key` from Vault when it runs,
-- so neither this migration nor cron.job carries a key. The probe reads no
-- body, and the 60 s timeout of 20261210090000 stays.
-- Environments without the job (Staging, Preview branches) skip it with a NOTICE;
-- without the two Vault secrets the job is left unchanged with a WARNING.
DO $health_probe_service_role$
DECLARE
  new_command constant text := $cmd$
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
             || '/functions/v1/carmen-health-probe',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$;
  job record;
  found_job boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'health probe service role: pg_cron not installed, skipped';
    RETURN;
  END IF;

  FOR job IN
    SELECT jobid, jobname, command
    FROM cron.job
    WHERE command ~ '/functions/v1/carmen-health-probe([^A-Za-z0-9_-]|$)'
  LOOP
    found_job := true;

    IF to_regclass('vault.secrets') IS NULL
       OR (SELECT count(*) FROM vault.secrets
           WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
      RAISE WARNING 'health probe service role: vault secrets project_url / service_role_key missing, job % (%) left unchanged',
        job.jobid, job.jobname;
      CONTINUE;
    END IF;

    IF job.command = new_command THEN
      RAISE NOTICE 'health probe service role: job % (%) already uses the Vault key', job.jobid, job.jobname;
      CONTINUE;
    END IF;

    PERFORM cron.alter_job(job.jobid, command := new_command);
    RAISE NOTICE 'health probe service role: job % (%) now sends the Vault service role key', job.jobid, job.jobname;
  END LOOP;

  IF NOT found_job THEN
    RAISE NOTICE 'health probe service role: no carmen-health-probe cron job, skipped';
  END IF;
END;
$health_probe_service_role$;
