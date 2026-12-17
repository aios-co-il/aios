-- F-A/F-B QA for 20261218001000: maskyoo client_in_tenant, managed agencies RPC.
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
  v_manager_a uuid := gen_random_uuid();
  v_member_a uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_agency_managed uuid;
  v_agency_other uuid;
  v_agency_shared uuid;
  v_client_other uuid;
  v_client_b uuid;
  v_manager_target uuid := gen_random_uuid();
  v_maskyoo_id uuid;
  v_rows bigint;
  v_forged_agency uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA maskyoo A', 'qa-maskyoo-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA maskyoo B', 'qa-maskyoo-b-' || v_tag) RETURNING id INTO v_t_b;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-maskyoo-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(
    ARRAY[
      v_owner_a, v_owner_b, v_manager_a, v_member_a, v_super, v_manager_target
    ]
  ) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner_a, 'owner'),
    (v_t_a, v_manager_a, 'team_manager'),
    (v_t_a, v_member_a, 'member'),
    (v_t_a, v_manager_target, 'team_manager'),
    (v_t_b, v_owner_b, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner_a, 'owner', v_t_a),
    (v_owner_b, 'owner', v_t_b),
    (v_manager_a, 'team_manager', v_t_a),
    (v_member_a, 'campaigner', v_t_a),
    (v_super, 'super_admin', NULL);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner_a, v_t_a),
    (v_owner_b, v_t_b),
    (v_manager_a, v_t_a),
    (v_member_a, v_t_a),
    (v_super, v_t_a),
    (v_manager_target, v_t_a);

  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA managed', v_t_a) RETURNING id INTO v_agency_managed;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA other', v_t_a) RETURNING id INTO v_agency_other;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA shared source', v_t_b) RETURNING id INTO v_agency_shared;

  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  VALUES (v_manager_a, v_agency_managed);

  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA other agency client', v_t_a, v_agency_other) RETURNING id INTO v_client_other;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA tenant B client', v_t_b, v_agency_shared) RETURNING id INTO v_client_b;

  INSERT INTO public.maskyoo_numbers (
    tenant_id, phone_last9, display_number, client_id, label
  ) VALUES (
    v_t_a, '123456789', '0501234567', v_client_other, 'orig'
  ) RETURNING id INTO v_maskyoo_id;

  INSERT INTO public.agency_tenant_access (
    source_tenant_id, agency_id, accessing_tenant_id, access_level
  ) VALUES (v_t_b, v_agency_shared, v_t_a, 'read_write');

  PERFORM pg_temp.qa_sign_in(v_manager_a);
  SET LOCAL ROLE authenticated;
  UPDATE public.maskyoo_numbers
  SET label = 'mgr-label', is_ignored = true
  WHERE id = v_maskyoo_id;
  INSERT INTO public.maskyoo_numbers (
    tenant_id, phone_last9, display_number, client_id
  ) VALUES (v_t_a, '987654321', '0509876543', v_client_other);
  BEGIN
    INSERT INTO public.maskyoo_numbers (
      tenant_id, phone_last9, display_number, client_id
    ) VALUES (v_t_a, '111222333', '0501112222', v_client_b);
    RAISE EXCEPTION 'forged cross-tenant client must be denied';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_member_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.maskyoo_numbers (
      tenant_id, phone_last9, display_number, client_id
    ) VALUES (v_t_a, '444555666', '0504445556', v_client_other);
    RAISE EXCEPTION 'member must not insert maskyoo_numbers';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_super);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.maskyoo_numbers (
    tenant_id, phone_last9, display_number, client_id
  ) VALUES (v_t_a, '777888999', '0507778889', v_client_other);
  RESET ROLE;

  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  VALUES (v_manager_target, v_agency_managed);

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  PERFORM public.replace_user_managed_agencies(
    v_manager_target,
    ARRAY[v_agency_managed, v_agency_shared]
  );
  SELECT count(*) INTO v_rows
  FROM public.user_managed_agencies
  WHERE user_id = v_manager_target AND agency_id = v_agency_shared;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'shared agency must link via replace_user_managed_agencies (saw %)', v_rows;
  END IF;

  SELECT count(*) INTO v_rows
  FROM public.user_managed_agencies
  WHERE user_id = v_manager_target;
  BEGIN
    PERFORM public.replace_user_managed_agencies(
      v_manager_target,
      ARRAY[v_forged_agency]
    );
    RAISE EXCEPTION 'forged agency must raise';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%agency not accessible%' THEN
        RAISE;
      END IF;
  END;
  SELECT count(*) INTO v_rows
  FROM public.user_managed_agencies
  WHERE user_id = v_manager_target;
  IF v_rows < 2 THEN
    RAISE EXCEPTION 'failed replace must not wipe managed agencies (saw %)', v_rows;
  END IF;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_owner_b);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.replace_user_managed_agencies(v_manager_target, ARRAY[v_agency_other]);
    RAISE EXCEPTION 'tenant B owner must not manage tenant A user';
  EXCEPTION
    WHEN insufficient_privilege OR SQLSTATE '42501' THEN NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%permission denied%' AND SQLERRM NOT LIKE '%user not found%' THEN
        RAISE;
      END IF;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  IF has_function_privilege(
    'anon',
    'public.client_belongs_to_tenant(uuid, uuid)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'anon must not execute client_belongs_to_tenant';
  END IF;
  IF has_function_privilege(
    'anon',
    'public.replace_user_managed_agencies(uuid, uuid[])',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'anon must not execute replace_user_managed_agencies';
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '', true);
END;
$test$;

SELECT 'junction_maskyoo_qa_followup_2: maskyoo and managed agencies QA passed' AS result;
ROLLBACK;