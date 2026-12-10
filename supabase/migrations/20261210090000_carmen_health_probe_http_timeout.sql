-- The carmen-health-probe cron job waits up to 60 s for the probe instead of
-- pg_net's 5 s default (aios#1679). The probe runs longer than 5 s, so every
-- run left a `net._http_response` row with a null status and "Timeout of
-- 5000 ms reached", which hid real pg_net failures. The probe itself kept
-- running and writing `service_health_checks`.
--
-- The job was created outside the migrations and its command carries a key,
-- so it is found by its function URL and only the timeout changes: the
-- schedule, URL, headers and body stay as they are, and this migration carries
-- no key. A command that sets a shorter timeout gets 60 s; one that calls
-- net.http_post with named arguments and no timeout gets `timeout_milliseconds`
-- as its first argument. Anything else is left unchanged with a WARNING.
-- Environments without the job (Staging, Preview branches) skip it with a NOTICE.
DO $health_probe_timeout$
DECLARE
  probe_timeout_ms constant integer := 60000;
  job record;
  current_timeout_ms integer;
  new_command text;
  found_job boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'health probe timeout: pg_cron not installed, skipped';
    RETURN;
  END IF;

  FOR job IN
    SELECT jobid, jobname, command
    FROM cron.job
    WHERE command ~ '/functions/v1/carmen-health-probe([^A-Za-z0-9_-]|$)'
  LOOP
    found_job := true;

    current_timeout_ms := substring(job.command FROM '(?i)timeout_milliseconds\s*(?::=|=>)\s*(\d+)')::integer;

    IF current_timeout_ms >= probe_timeout_ms THEN
      new_command := job.command;
    ELSIF current_timeout_ms IS NOT NULL THEN
      new_command := regexp_replace(
        job.command,
        'timeout_milliseconds\s*(:=|=>)\s*\d+',
        'timeout_milliseconds := ' || probe_timeout_ms,
        'i'
      );
    ELSIF job.command ~* 'net\.http_post\s*\(\s*url\s*(:=|=>)' THEN
      new_command := regexp_replace(
        job.command,
        'net\.http_post\s*\(',
        'net.http_post(timeout_milliseconds := ' || probe_timeout_ms || ', ',
        'i'
      );
    ELSE
      RAISE WARNING 'health probe timeout: job % (%) does not call net.http_post with named arguments, left unchanged',
        job.jobid, job.jobname;
      CONTINUE;
    END IF;

    IF new_command = job.command THEN
      RAISE NOTICE 'health probe timeout: job % (%) already waits % ms, left unchanged',
        job.jobid, job.jobname, current_timeout_ms;
      CONTINUE;
    END IF;

    PERFORM cron.alter_job(job.jobid, command := new_command);
    RAISE NOTICE 'health probe timeout: job % (%) now waits % ms', job.jobid, job.jobname, probe_timeout_ms;
  END LOOP;

  IF NOT found_job THEN
    RAISE NOTICE 'health probe timeout: no carmen-health-probe cron job, skipped';
  END IF;
END;
$health_probe_timeout$;
