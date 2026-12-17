-- run_ddl_once must not be executable by anon or authenticated (service role only).
BEGIN;
CREATE TEMP TABLE run_ddl_once_grant_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO run_ddl_once_grant_results
SELECT 'anon cannot execute run_ddl_once',
  NOT has_function_privilege('anon', 'public.run_ddl_once(text)', 'EXECUTE');

INSERT INTO run_ddl_once_grant_results
SELECT 'authenticated cannot execute run_ddl_once',
  NOT has_function_privilege(
    'authenticated',
    'public.run_ddl_once(text)',
    'EXECUTE'
  );

INSERT INTO run_ddl_once_grant_results
SELECT 'service_role can execute run_ddl_once',
  has_function_privilege(
    'service_role',
    'public.run_ddl_once(text)',
    'EXECUTE'
  );

INSERT INTO run_ddl_once_grant_results
SELECT 'anon cannot execute run_system_cron_job_now',
  NOT has_function_privilege(
    'anon',
    'public.run_system_cron_job_now(bigint)',
    'EXECUTE'
  );

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM run_ddl_once_grant_results WHERE NOT passed;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'run_ddl_once_grants: % failing check(s)', v_fail;
  END IF;
END;
$test$;

ROLLBACK;