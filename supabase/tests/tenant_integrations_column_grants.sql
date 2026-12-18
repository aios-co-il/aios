-- Column grants on tenant_integrations (20261217235000): public projection,
-- insert/update returning, api_key hidden from members.
BEGIN;

CREATE FUNCTION pg_temp.ti_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_tenant uuid;
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_id uuid;
  v_cols text :=
    'id, tenant_id, user_id, integration_type, company_id, is_active, '
    || 'auto_sync_enabled, last_sync_at, settings, created_at, updated_at, '
    || 'instance_id, api_token_last_4, shared_from_integration_id, display_name, '
    || 'connection_visibility';
  v_key text;
  v_n bigint;
  failures text[] := '{}';
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA TI cols', 'qa-ti-cols-' || v_tag) RETURNING id INTO v_tenant;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-ti-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member, v_super]) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'),
    (v_tenant, v_member, 'member'),
    (v_tenant, v_super, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_tenant),
    (v_super, 'super_admin', NULL);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_tenant),
    (v_member, v_tenant),
    (v_super, v_tenant);

  SET LOCAL ROLE service_role;
  INSERT INTO public.tenant_integrations (
    tenant_id, user_id, integration_type, api_key, settings, api_token_last_4, is_active
  ) VALUES (
    v_tenant, v_owner, 'manychat', 'secret-' || v_tag, '{}'::jsonb, 'txxx', true
  ) RETURNING id INTO v_id;
  RESET ROLE;

  -- Owner: public select, update returning, no direct api_key, rpc ok
  PERFORM pg_temp.ti_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  EXECUTE format(
    'SELECT count(*) FROM (SELECT %s FROM public.tenant_integrations WHERE id = %L) q',
    v_cols, v_id
  ) INTO v_n;
  IF v_n <> 1 THEN
    failures := failures || format('owner public select count %s', v_n);
  END IF;
  EXECUTE format(
    'UPDATE public.tenant_integrations SET display_name = %L WHERE id = %L RETURNING %s',
    'renamed', v_id, v_cols
  );
  BEGIN
    SELECT api_key INTO v_key FROM public.tenant_integrations WHERE id = v_id;
    failures := failures || 'owner direct api_key select succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  v_key := public.tenant_integration_api_key(v_id);
  IF v_key IS DISTINCT FROM 'secret-' || v_tag THEN
    failures := failures || format('owner rpc api_key got %', coalesce(v_key, '<null>'));
  END IF;
  RESET ROLE;

  -- Super admin: public select on the row
  PERFORM pg_temp.ti_sign_in(v_super);
  SET LOCAL ROLE authenticated;
  EXECUTE format(
    'SELECT count(*) FROM (SELECT %s FROM public.tenant_integrations WHERE id = %L) q',
    v_cols, v_id
  ) INTO v_n;
  IF v_n <> 1 THEN
    failures := failures || format('super_admin public select count %s', v_n);
  END IF;
  RESET ROLE;

  -- Member: granted columns when RLS allows; api_key column denied
  PERFORM pg_temp.ti_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT api_key INTO v_key FROM public.tenant_integrations WHERE id = v_id;
    failures := failures || 'member direct api_key select succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  v_key := public.tenant_integration_api_key(v_id);
  IF v_key IS NOT NULL THEN
    failures := failures || 'member rpc returned api_key';
  END IF;
  RESET ROLE;

  IF array_length(failures, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'tenant_integrations_column_grants: %', array_to_string(failures, '; ');
  END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END;
$test$;

SELECT 'tenant_integrations_column_grants: public select/returning, api_key rpc' AS result;
ROLLBACK;