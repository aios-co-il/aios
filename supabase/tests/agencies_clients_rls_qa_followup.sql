-- QA follow-up for 20261217235000_agencies_clients_rls_qa_followup.sql (#2393).
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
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
  v_t_a uuid;
  v_t_b uuid;
  v_owner_a uuid := gen_random_uuid();
  v_owner_b uuid := gen_random_uuid();
  v_team_mgr uuid := gen_random_uuid();
  v_sales uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_agency_a uuid;
  v_agency_b uuid;
  v_integration uuid;
  v_n integer;
  v_row_cnt bigint;
  v_key text;
  v_agency_name text;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA RLS QA A', 'qa-rls-qa-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA RLS QA B', 'qa-rls-qa-b-' || v_tag) RETURNING id INTO v_t_b;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-rls-qa-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner_a, v_owner_b, v_team_mgr, v_sales, v_member]) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner_a, 'owner'),
    (v_t_a, v_team_mgr, 'member'),
    (v_t_a, v_sales, 'member'),
    (v_t_a, v_member, 'member'),
    (v_t_b, v_owner_b, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner_a, 'owner', v_t_a),
    (v_owner_b, 'owner', v_t_b),
    (v_team_mgr, 'team_manager', v_t_a),
    (v_sales, 'sales_person', v_t_a);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner_a, v_t_a),
    (v_owner_b, v_t_b),
    (v_team_mgr, v_t_a),
    (v_sales, v_t_a),
    (v_member, v_t_a);

  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('Agency A', v_t_a) RETURNING id INTO v_agency_a;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('Agency B', v_t_b) RETURNING id INTO v_agency_b;

  INSERT INTO public.tenant_integrations (
    tenant_id, user_id, integration_type, api_key, is_active
  ) VALUES (
    v_t_a, v_owner_a, 'manychat', 'secret-key-' || v_tag, true
  ) RETURNING id INTO v_integration;

  -- Anon reads return zero rows without permission errors (PostgREST 200 []).
  SET LOCAL ROLE anon;
  SELECT count(*)::integer INTO v_n FROM public.tenant_integrations;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'anon tenant_integrations: expected 0 rows, got %', v_n;
  END IF;
  SELECT count(*)::integer INTO v_n FROM public.integration_user_permissions;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'anon integration_user_permissions: expected 0 rows, got %', v_n;
  END IF;
  RESET ROLE;

  -- Cross-tenant agency_id on client insert is denied for campaigner-capable sales_person.
  PERFORM pg_temp.qa_sign_in(v_sales);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.clients (name, tenant_id, agency_id)
    VALUES ('Cross agency client', v_t_a, v_agency_b);
    RAISE EXCEPTION 'sales_person must not insert client with another tenant agency';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Valid agency: team_manager and sales_person may insert.
  PERFORM pg_temp.qa_sign_in(v_team_mgr);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('TM client', v_t_a, v_agency_a);
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_sales);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('Sales client', v_t_a, v_agency_a);
  RESET ROLE;

  -- Owner may update agencies in tenant A; team_manager may not.
  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  UPDATE public.agencies SET name = 'Agency A renamed' WHERE id = v_agency_a;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_team_mgr);
  SET LOCAL ROLE authenticated;
  UPDATE public.agencies SET name = 'Hijack' WHERE id = v_agency_a;
  GET DIAGNOSTICS v_row_cnt = ROW_COUNT;
  IF v_row_cnt <> 0 THEN
    RAISE EXCEPTION 'team_manager must not update agencies (updated % rows)', v_row_cnt;
  END IF;
  RESET ROLE;

  SET LOCAL ROLE service_role;
  SELECT name INTO v_agency_name FROM public.agencies WHERE id = v_agency_a;
  IF v_agency_name IS DISTINCT FROM 'Agency A renamed' THEN
    RAISE EXCEPTION 'agency name changed to %', coalesce(v_agency_name, '<null>');
  END IF;
  RESET ROLE;

  -- Multi-tenant owner B cannot insert into tenant A agencies.
  PERFORM pg_temp.qa_sign_in(v_owner_b);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.agencies (name, tenant_id)
    VALUES ('Intruder agency', v_t_a);
    RAISE EXCEPTION 'owner B must not insert agency into tenant A';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Members cannot SELECT api_key; owners read secrets via RPC or service role.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT api_key INTO v_key FROM public.tenant_integrations WHERE id = v_integration;
    RAISE EXCEPTION 'member must not select api_key column';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  v_key := public.tenant_integration_api_key(v_integration);
  IF v_key IS NOT NULL THEN
    RAISE EXCEPTION 'member must not read api_key via rpc';
  END IF;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT api_key INTO v_key FROM public.tenant_integrations WHERE id = v_integration;
    RAISE EXCEPTION 'owner direct select api_key should be revoked';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  v_key := public.tenant_integration_api_key(v_integration);
  IF v_key IS DISTINCT FROM 'secret-key-' || v_tag THEN
    RAISE EXCEPTION 'owner rpc api_key got %', coalesce(v_key, '<null>');
  END IF;
  RESET ROLE;

  SET LOCAL ROLE service_role;
  SELECT api_key INTO v_key FROM public.tenant_integrations WHERE id = v_integration;
  IF v_key IS DISTINCT FROM 'secret-key-' || v_tag THEN
    RAISE EXCEPTION 'service_role api_key got %', coalesce(v_key, '<null>');
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '', true);
END;
$test$;

SELECT 'agencies_clients_rls_qa_followup: anon empty reads, agency binding, roles, secrets' AS result;
ROLLBACK;
