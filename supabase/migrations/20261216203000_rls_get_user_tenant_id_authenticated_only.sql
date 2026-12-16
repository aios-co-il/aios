-- Follow-up to get_user_tenant_id anon revoke (#2326): stop evaluating the helper under anon-facing RLS,
-- deterministic tenant ordering, and block cross-user RPC lookup for JWT callers.

CREATE OR REPLACE FUNCTION public.get_user_tenant_id(_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _jwt_role text;
  _caller uuid;
BEGIN
  IF _user_id IS NULL THEN
    RETURN NULL;
  END IF;

  _jwt_role := coalesce(auth.jwt() ->> 'role', '');
  _caller := auth.uid();

  IF _jwt_role <> 'service_role'
     AND _caller IS DISTINCT FROM _user_id
     AND NOT (_caller IS NULL AND session_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NULL;
  END IF;

  RETURN (
    SELECT tenant_id
    FROM (
      SELECT tenant_id, 0 AS ord
      FROM public.user_active_tenant
      WHERE user_id = _user_id
      UNION ALL
      SELECT tenant_id, 1 AS ord
      FROM (
        SELECT tenant_id
        FROM public.tenant_users
        WHERE user_id = _user_id
        ORDER BY created_at ASC, tenant_id ASC
        LIMIT 1
      ) fallback
    ) ranked
    ORDER BY ord ASC, tenant_id ASC
    LIMIT 1
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO service_role;


-- Policies that call get_user_tenant_id apply to authenticated callers only (discovered from catalog;
-- static names drift from schema.sql).
DO $policy_scope$
DECLARE
  _pol record;
BEGIN
  FOR _pol IN
    SELECT schemaname, tablename, policyname, roles
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
      AND (
        coalesce(qual, '') ILIKE '%get_user_tenant_id%'
        OR coalesce(with_check, '') ILIKE '%get_user_tenant_id%'
      )
      AND roles IS DISTINCT FROM ARRAY['authenticated']::name[]
      AND NOT (roles = ARRAY['service_role']::name[])
  LOOP
    EXECUTE format(
      'ALTER POLICY %I ON %I.%I TO authenticated',
      _pol.policyname,
      _pol.schemaname,
      _pol.tablename
    );
  END LOOP;
END;
$policy_scope$;
