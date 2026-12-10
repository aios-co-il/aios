-- The owner's default project (20261210190000_carmen_project_route_default, aios#1736): a super
-- admin marks one of their own routes as the default, a second active default is refused, and
-- an inactive one does not count. Synthetic user and tenant inside a rolled-back transaction.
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

  -- A second active default is refused.
  BEGIN
    UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_cto;
    RAISE EXCEPTION 'a second active default for the same owner must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- An inactive default does not count.
  UPDATE public.carmen_project_routes SET active = false WHERE id = v_lilo;
  UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_cto;
  RESET ROLE;
END;
$test$;

ROLLBACK;
