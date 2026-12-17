-- Revoke client execution of run_ddl_once and other privileged SECURITY DEFINER helpers from anon.

CREATE OR REPLACE FUNCTION public.run_ddl_once(sql text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     AND current_user::text <> 'service_role'
     AND session_user::text NOT IN ('postgres', 'supabase_admin', 'authenticator') THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  EXECUTE sql;
  RETURN 'ok';
EXCEPTION
  WHEN OTHERS THEN
    RETURN SQLERRM;
END;
$function$;

REVOKE ALL ON FUNCTION public.run_ddl_once(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_ddl_once(text) TO service_role;

-- Cron runner is super-admin gated inside the function; anon must not invoke it.
REVOKE ALL ON FUNCTION public.run_system_cron_job_now(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_system_cron_job_now(bigint) TO authenticated, service_role;

-- Privileged SECURITY DEFINER routines that must never run as anon.
DO $revoke_dangerous$
DECLARE
  _fn record;
  _deny constant name[] := ARRAY[
    'enqueue_job',
    'claim_next_job',
    'complete_job',
    'cleanup_old_jobs',
    'cleanup_old_events',
    'copy_tenant_template',
    'copy_custom_fields_to_tenant',
    'initialize_all_tenants_menu_items',
    'initialize_default_custom_fields',
    'initialize_default_pipeline_stages',
    'carmen_send_activation',
    'claude_notify_david',
    'archive_leads',
    'rls_auto_enable',
    'merge_orphan_profile_by_email',
    'assign_role_by_email',
    'create_client_with_assignment',
    'run_ddl_once',
    'run_system_cron_job_now'
  ];
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.proname = ANY (_deny)
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', _fn.sig);
  END LOOP;
END;
$revoke_dangerous$;

-- Client roles must not TRUNCATE (bypasses RLS/triggers) or hold REFERENCES/TRIGGER on app tables.
DO $revoke_client_table_privs$
DECLARE
  _tbl record;
BEGIN
  FOR _tbl IN
    SELECT c.oid::regclass AS rel
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format(
      'REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE %s FROM PUBLIC, anon, authenticated',
      _tbl.rel
    );
  END LOOP;
END;
$revoke_client_table_privs$;