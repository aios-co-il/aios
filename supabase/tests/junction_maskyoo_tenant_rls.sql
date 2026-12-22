-- Junction tables and maskyoo_numbers must not leak other tenants to owners/campaigners.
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
  v_campaigner_b uuid := gen_random_uuid();
  v_agency_a uuid;
  v_agency_b uuid;
  v_sp_a uuid;
  v_sp_b uuid;
  v_client_a uuid;
  v_client_b uuid;
  v_rows bigint;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA junction A', 'qa-junction-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA junction B', 'qa-junction-b-' || v_tag) RETURNING id INTO v_t_b;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-junction-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(
    ARRAY[v_owner_a, v_owner_b, v_campaigner_a, v_campaigner_b]
  ) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner_a, 'owner'),
    (v_t_b, v_owner_b, 'owner'),
    (v_t_a, v_campaigner_a, 'campaigner'),
    (v_t_b, v_campaigner_b, 'campaigner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner_a, 'owner', v_t_a),
    (v_owner_b, 'owner', v_t_b),
    (v_campaigner_a, 'campaigner', v_t_a),
    (v_campaigner_b, 'campaigner', v_t_b);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner_a, v_t_a),
    (v_owner_b, v_t_b),
    (v_campaigner_a, v_t_a),
    (v_campaigner_b, v_t_b);

  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA agency A', v_t_a) RETURNING id INTO v_agency_a;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA agency B', v_t_b) RETURNING id INTO v_agency_b;
  INSERT INTO public.sales_people (full_name, tenant_id, agency_id)
  VALUES ('QA SP A', v_t_a, v_agency_a) RETURNING id INTO v_sp_a;
  INSERT INTO public.sales_people (full_name, tenant_id, agency_id)
  VALUES ('QA SP B', v_t_b, v_agency_b) RETURNING id INTO v_sp_b;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA client A', v_t_a, v_agency_a) RETURNING id INTO v_client_a;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA client B', v_t_b, v_agency_b) RETURNING id INTO v_client_b;

  INSERT INTO public.sales_person_agencies (sales_person_id, agency_id)
  VALUES (v_sp_b, v_agency_b);
  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  VALUES (v_owner_b, v_agency_b);
  INSERT INTO public.maskyoo_numbers (
    tenant_id, phone_last9, display_number, client_id
  ) VALUES (v_t_b, '111222333', '0501112223', v_client_b);

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.sales_person_agencies;
  IF v_rows > 0 THEN
    RAISE EXCEPTION 'owner A must not see foreign sales_person_agencies (saw %)', v_rows;
  END IF;
  SELECT count(*) INTO v_rows FROM public.user_managed_agencies;
  IF v_rows > 0 THEN
    RAISE EXCEPTION 'owner A must not see foreign user_managed_agencies';
  END IF;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_campaigner_a);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.maskyoo_numbers;
  IF v_rows > 0 THEN
    RAISE EXCEPTION 'campaigner A must not see tenant B maskyoo_numbers';
  END IF;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.user_managed_agencies (user_id, agency_id)
    VALUES (v_owner_a, v_agency_b);
    RAISE EXCEPTION 'owner A must not link managed agency in tenant B';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.user_managed_agencies (user_id, agency_id)
    VALUES (v_owner_b, v_agency_a);
    RAISE EXCEPTION 'owner A must not assign managed agency to foreign user';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  INSERT INTO public.agency_tenant_access (
    source_tenant_id, agency_id, accessing_tenant_id, access_level
  ) VALUES (v_t_a, v_agency_a, v_t_b, 'read_write');

  PERFORM pg_temp.qa_sign_in(v_owner_b);
  SET LOCAL ROLE authenticated;
  PERFORM public.replace_sales_person_agencies(v_sp_b, ARRAY[v_agency_b, v_agency_a]);
  SELECT count(*) INTO v_rows
  FROM public.sales_person_agencies
  WHERE sales_person_id = v_sp_b AND agency_id = v_agency_a;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'shared agency link via agency_tenant_access must succeed (saw %)', v_rows;
  END IF;
  RESET ROLE;

  INSERT INTO public.user_managed_agencies (user_id, agency_id) VALUES
    (v_owner_a, v_agency_a),
    (v_owner_b, v_agency_a);

  PERFORM pg_temp.qa_sign_in(v_owner_b);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows
  FROM public.user_managed_agencies
  WHERE user_id = v_owner_a;
  IF v_rows > 0 THEN
    RAISE EXCEPTION 'owner B must not see tenant A user links to the shared agency (saw %)', v_rows;
  END IF;
  BEGIN
    UPDATE public.user_managed_agencies
    SET user_id = v_owner_b
    WHERE user_id = v_owner_a AND agency_id = v_agency_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      RAISE EXCEPTION 'owner B must not reassign a tenant A user link';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
    WHEN unique_violation THEN
      RAISE EXCEPTION 'owner B reassign must be denied by RLS, not the unique index';
  END;
  RESET ROLE;

  PERFORM pg_temp.qa_sign_in(v_owner_a);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.maskyoo_numbers (
      tenant_id, phone_last9, display_number, client_id
    ) VALUES (v_t_a, '444555666', '0504445556', v_client_b);
    RAISE EXCEPTION 'maskyoo insert must reject cross-tenant client_id';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  BEGIN
    SELECT count(*) INTO v_rows FROM public.user_managed_agencies;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE EXCEPTION 'anon user_managed_agencies must return empty rows, not privilege error';
    WHEN OTHERS THEN
      RAISE;
  END;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'anon user_managed_agencies expected 0 rows, saw %', v_rows;
  END IF;
  BEGIN
    SELECT count(*) INTO v_rows FROM public.maskyoo_numbers;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE EXCEPTION 'anon maskyoo_numbers must return empty rows, not privilege error';
    WHEN OTHERS THEN
      RAISE;
  END;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'anon maskyoo_numbers expected 0 rows, saw %', v_rows;
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '', true);
END;
$test$;

SELECT 'junction_maskyoo_tenant_rls: cross-tenant junction and maskyoo reads passed' AS result;
ROLLBACK;