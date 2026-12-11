-- One sender, one default project (20261211080000_carmen_project_route_default_owner_guard,
-- aios#1736): a second owner's default that lists the same phone is refused, also when written
-- in another format; a different phone, a non-default and an inactive route are not. Synthetic
-- users and tenant inside a rolled-back transaction.
BEGIN;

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
  v_david uuid := gen_random_uuid();
  v_ana uuid := gen_random_uuid();
  v_tenant uuid;
  v_ana_route uuid;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (v_david, 'qa-guard-d-' || v_david || '@example.invalid'),
    (v_ana, 'qa-guard-a-' || v_ana || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK default guard', 'qa-dg-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant, v_david, 'owner'), (v_tenant, v_ana, 'member');
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (v_david, NULL, 'super_admin'), (v_ana, NULL, 'super_admin');

  -- David's default lists his phone.
  PERFORM pg_temp.qa_sign_in(v_david);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones, is_default)
  VALUES (v_tenant, v_david, 'לילו', 'לילו', 'session_abc123', ARRAY['0521234567'], true);
  RESET ROLE;

  -- Ana's route with the same phone is fine while it is not a default.
  PERFORM pg_temp.qa_sign_in(v_ana);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones)
  VALUES (v_tenant, v_ana, 'PA', 'PA', 'session_abc123', ARRAY['+972-52-123-4567'])
  RETURNING id INTO v_ana_route;

  -- Making it her default is refused, though the phone is written differently.
  BEGIN
    UPDATE public.carmen_project_routes SET is_default = true WHERE id = v_ana_route;
    RAISE EXCEPTION 'a second owner''s default with the same phone must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- With another phone it is allowed.
  UPDATE public.carmen_project_routes
     SET allowed_phones = ARRAY['0539876543'], is_default = true
   WHERE id = v_ana_route;

  -- Adding David's phone to her default afterwards is refused too.
  BEGIN
    UPDATE public.carmen_project_routes
       SET allowed_phones = ARRAY['0539876543', '972521234567']
     WHERE id = v_ana_route;
    RAISE EXCEPTION 'adding a taken phone to a default must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  RESET ROLE;

  -- An inactive default of David's does not block her.
  UPDATE public.carmen_project_routes SET active = false
   WHERE tenant_id = v_tenant AND owner_user_id = v_david;
  PERFORM pg_temp.qa_sign_in(v_ana);
  SET LOCAL ROLE authenticated;
  UPDATE public.carmen_project_routes
     SET allowed_phones = ARRAY['0539876543', '972521234567']
   WHERE id = v_ana_route;
  RESET ROLE;
END;
$test$;

ROLLBACK;
