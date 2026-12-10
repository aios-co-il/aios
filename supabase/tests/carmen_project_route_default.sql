-- The owner's default project (20261210190000_carmen_project_route_default and
-- 20261210193000_carmen_project_route_default_swap, aios#1736): a super admin marks one of their
-- own routes as the default, a new default replaces the old one in the same write, a failed
-- write keeps the old one, and an inactive one does not count. Synthetic user and tenant inside a rolled-back transaction.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_admin uuid := gen_random_uuid();
  v_tenant uuid;
  v_lilo uuid;
  v_cto uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_admin, 'qa-route-default-' || v_admin || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK default route', 'qa-rd-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_admin, 'owner');
  INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES (v_admin, NULL, 'super_admin');

  -- A new route is not the default.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
  VALUES (v_tenant, v_admin, 'לילו', 'לילו', 'session_abc123')
  RETURNING id INTO v_lilo;
  IF (SELECT is_default FROM public.carmen_project_routes WHERE id = v_lilo) THEN
    RAISE EXCEPTION 'a new route must not be the default';
  END IF;

  -- The owner marks it as the default.
  UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_lilo;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
  VALUES (v_tenant, v_admin, 'CTO', 'CTO', 'session_abc123')
  RETURNING id INTO v_cto;

  -- A new default replaces the old one.
  UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_cto;
  IF (SELECT is_default FROM public.carmen_project_routes WHERE id = v_lilo) THEN
    RAISE EXCEPTION 'the previous default must be unmarked';
  END IF;

  -- A default write that fails keeps the previous default.
  BEGIN
    INSERT INTO public.carmen_project_routes
      (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, is_default)
    VALUES (v_tenant, v_admin, 'cto', 'CTO 2', 'session_abc123', true);
    RAISE EXCEPTION 'a taken trigger word must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF NOT (SELECT is_default FROM public.carmen_project_routes WHERE id = v_cto) THEN
    RAISE EXCEPTION 'a failed write must keep the previous default';
  END IF;

  -- An inactive default does not count: the index still refuses two active ones.
  UPDATE public.carmen_project_routes SET active = false WHERE id = v_cto;
  UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_lilo;
  IF NOT (SELECT is_default FROM public.carmen_project_routes WHERE id = v_cto) THEN
    RAISE EXCEPTION 'an inactive default must stay as it was';
  END IF;
  RESET ROLE;
END;
$test$;

ROLLBACK;
