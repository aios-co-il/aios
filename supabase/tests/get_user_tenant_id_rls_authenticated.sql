-- get_user_tenant_id RLS scope: anon reads on tenant tables do not error; cross-user RPC is null;
-- active tenant wins over membership fallback with deterministic tie-break.
BEGIN;

CREATE FUNCTION pg_temp.qa_jwt(p_user uuid, p_role text DEFAULT 'authenticated')
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', p_role)::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_user uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_early uuid;
  v_late uuid;
  v_tenant_early uuid;
  v_tenant_late uuid;
  v_res uuid;
  v_count bigint;
  v_err text;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES
    (v_user, 'qa-gut-' || v_tag || '@example.invalid'),
    (v_other, 'qa-gut-other-' || v_tag || '@example.invalid');

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA GUT early', 'qa-gut-e-' || v_tag)
  RETURNING id INTO v_tenant_early;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA GUT late', 'qa-gut-l-' || v_tag)
  RETURNING id INTO v_tenant_late;

  INSERT INTO public.tenant_users (tenant_id, user_id, role, created_at) VALUES
    (v_tenant_early, v_user, 'member', '2020-01-01'::timestamptz),
    (v_tenant_late, v_user, 'member', '2021-01-01'::timestamptz);
  INSERT INTO public.user_active_tenant (user_id, tenant_id)
  VALUES (v_user, v_tenant_late);

  v_res := public.get_user_tenant_id(v_user);
  IF v_res IS DISTINCT FROM v_tenant_late THEN
    RAISE EXCEPTION 'ordering: expected active tenant %, got %', v_tenant_late, v_res;
  END IF;

  DELETE FROM public.user_active_tenant WHERE user_id = v_user;
  v_res := public.get_user_tenant_id(v_user);
  IF v_res IS DISTINCT FROM v_tenant_early THEN
    RAISE EXCEPTION 'ordering: without active pin expected earliest membership %, got %',
      v_tenant_early, v_res;
  END IF;

  PERFORM pg_temp.qa_jwt(v_user, 'authenticated');
  SET LOCAL ROLE authenticated;
  v_res := public.get_user_tenant_id(v_other);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  IF v_res IS NOT NULL THEN
    RAISE EXCEPTION 'cross-user: authenticated caller expected null, got %', v_res;
  END IF;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  BEGIN
    SELECT count(*) INTO v_count FROM public.tenant_settings;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_count := -1;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'anon tenant_settings query raised %: %', SQLSTATE, v_err;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  IF v_count < 0 THEN
    RAISE EXCEPTION 'anon tenant_settings: unexpected hard deny (want empty result, not privilege error)';
  END IF;
END;
$test$;

ROLLBACK;