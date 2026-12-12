-- The Meta ads sync cron jobs (cron-sync-facebook-insights and
-- cron-sync-facebook-ecommerce) call the syncs with the service role key from
-- Vault, like the other crons, instead of the anon JWT written into their
-- commands. Both functions now refuse every caller but the service role (a run
-- syncs every tenant's Meta reports with their stored tokens and chains the
-- campaign pulse) and sit behind the JWT gateway, so with the anon key every
-- run would get 401. Their next-batch kicks (kick_internal_function) already
-- send the Vault key.
--
-- The jobs were created outside the migrations, so they are found by their
-- function URL and keep their id, name and schedule; only the command is
-- rebuilt. The new command reads `project_url` and `service_role_key` from
-- Vault when it runs, so neither this migration nor cron.job carries a key.
-- The job's body is kept when it is a plain JSON literal ('{}' otherwise: a
-- run reads only batch_offset and table_ids, and a cron run starts a full sync
-- at offset 0), and so is its timeout_milliseconds (pg_net's 5000 when unset).
-- Environments without the jobs (Staging, Preview branches) skip them with a
-- NOTICE; without the two Vault secrets a job is left unchanged with a WARNING.
DO $fb_ads_sync_service_role$
DECLARE
  command_template constant text := $cmd$
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
             || '/functions/v1/%s',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
        )
      ),
      body := %s,
      timeout_milliseconds := %s
    );
  $cmd$;
  fn text;
  new_command text;
  body_sql text;
  timeout_ms text;
  job record;
  found_job boolean;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'fb ads sync service role: pg_cron not installed, skipped';
    RETURN;
  END IF;

  FOREACH fn IN ARRAY ARRAY['cron-sync-facebook-insights', 'cron-sync-facebook-ecommerce'] LOOP
    found_job := false;

    FOR job IN
      SELECT jobid, jobname, command
      FROM cron.job
      WHERE command ~ ('/functions/v1/' || fn || '([^A-Za-z0-9_-]|$)')
    LOOP
      found_job := true;

      IF to_regclass('vault.secrets') IS NULL
         OR (SELECT count(*) FROM vault.secrets
             WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
        RAISE WARNING 'fb ads sync service role: vault secrets project_url / service_role_key missing, job % (%) left unchanged',
          job.jobid, job.jobname;
        CONTINUE;
      END IF;

      body_sql := coalesce(
        substring(job.command from $re$body\s*:=\s*('(?:[^']|'')*'::jsonb)$re$),
        $lit$'{}'::jsonb$lit$
      );
      timeout_ms := coalesce(
        substring(job.command from 'timeout_milliseconds\s*:=\s*([0-9]+)'),
        '5000'
      );
      new_command := format(command_template, fn, body_sql, timeout_ms);

      IF job.command = new_command THEN
        RAISE NOTICE 'fb ads sync service role: job % (%) already uses the Vault key', job.jobid, job.jobname;
        CONTINUE;
      END IF;

      PERFORM cron.alter_job(job.jobid, command := new_command);
      RAISE NOTICE 'fb ads sync service role: job % (%) now sends the Vault service role key (body %, timeout % ms)',
        job.jobid, job.jobname, body_sql, timeout_ms;
    END LOOP;

    IF NOT found_job THEN
      RAISE NOTICE 'fb ads sync service role: no % cron job, skipped', fn;
    END IF;
  END LOOP;
END;
$fb_ads_sync_service_role$;
