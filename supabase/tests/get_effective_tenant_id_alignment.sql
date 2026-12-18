-- get_effective_tenant_id must match get_user_tenant_id(auth.uid()) for multi-tenant users.
BEGIN;

CREATE FUNCTION pg_temp.qa_jwt(p_user uuid)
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
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_user uuid := gen_random_uuid();
  v_t_a uuid;
  v_t_b uuid;
  v_expected uuid;
  v_eff uuid;
  v_gut uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_user, 'qa-eff-' || v_tag || '@example.invalid');

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA EFF A', 'qa-eff-a-' || v_tag)
  RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA EFF B', 'qa-eff-b-' || v_tag)
  RETURNING id INTO v_t_b;

  INSERT INTO public.tenant_users (tenant_id, user_id, role, created_at) VALUES
    (v_t_a, v_user, 'member', '2024-06-01'::timestamptz),
    (v_t_b, v_user, 'member', '2024-06-01'::timestamptz);

  SELECT tu.tenant_id
  INTO v_expected
  FROM public.tenant_users tu
  WHERE tu.user_id = v_user
  ORDER BY tu.created_at ASC, tu.id ASC
  LIMIT 1;

  v_gut := public.get_user_tenant_id(v_user);
  IF v_gut IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'tie-break: expected %, got %', v_expected, v_gut;
  END IF;

  PERFORM pg_temp.qa_jwt(v_user);
  SET LOCAL ROLE authenticated;
  v_eff := public.get_effective_tenant_id();
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  IF v_eff IS DISTINCT FROM v_gut THEN
    RAISE EXCEPTION 'alignment: get_effective_tenant_id % != get_user_tenant_id %',
      v_eff, v_gut;
  END IF;
END;
$test$;

ROLLBACK;