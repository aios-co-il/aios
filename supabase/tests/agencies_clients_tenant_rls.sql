-- Agencies/clients/integrations RLS: rows must stay in the caller's tenant membership.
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
  v_campaigner_a uuid := gen_random_uuid();
  v_member_a uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_agency_a uuid;
  v_integration_a uuid;
  v_new_id uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA agencies RLS A', 'qa-agencies-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA agencies RLS B', 'qa-agencies-b-' || v_tag) RETURNING id INTO v_t_b;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-agencies-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(
    ARRAY[v_owner_a, v_owner_b, v_campaigner_a, v_member_a, v_outsider]
  ) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner_a, 'owner'),
    (v_t_a, v_campaigner_a, 'campaigner'),
    (v_t_a, v_member_a, 'member'),
    (v_t_b, v_owner_b, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner_a, 'owner', v_t_a),
    (v_owner_b, 'owner', v_t_b),
    (v_campaigner_a, 'campaigner', v_t_a);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner_a, v_t_a),
    (v_owner_b, v_t_b),
    (v_campaigner_a, v_t_a),
    (v_member_a, v_t_a);

  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA seed agency A', v_t_a) RETURNING id INTO v_agency_a;

  -- Owner creates an agency in their tenant.
  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA owner agency', v_t_a);
  RESET ROLE;

  -- Owner cannot create an agency in another tenant.
  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.agencies (name, tenant_id)
    VALUES ('QA cross-tenant agency', v_t_b);
    RAISE EXCEPTION 'owner must not insert agency into another tenant';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Campaigner cannot insert a client into another tenant.
  PERFORM pg_temp.qa_sign_in(v_campaigner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.clients (name, tenant_id, agency_id)
    VALUES ('QA cross client', v_t_b, v_agency_a);
    RAISE EXCEPTION 'campaigner must not insert client into another tenant';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Plain member cannot insert clients in own tenant without role.
  PERFORM pg_temp.qa_sign_in(v_member_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.clients (name, tenant_id, agency_id)
    VALUES ('QA member client', v_t_a, v_agency_a);
    RAISE EXCEPTION 'member without role must not insert client';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Integration row must stay in a tenant the user belongs to.
  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active)
  VALUES (v_t_a, v_owner_a, 'sumit', false)
  RETURNING id INTO v_integration_a;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.tenant_integrations
    SET tenant_id = v_t_b
    WHERE id = v_integration_a;
    RAISE EXCEPTION 'owner must not move integration to another tenant';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Outsider cannot insert into tenant_a integrations.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active)
    VALUES (v_t_a, v_outsider, 'sumit', false);
    RAISE EXCEPTION 'outsider must not insert tenant integration';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '', true);
END;
$test$;

SELECT 'agencies_clients_tenant_rls: owner, campaigner, member, outsider and integration move checks passed' AS result;
ROLLBACK;