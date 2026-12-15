-- One sender, one default project (20261211080000_carmen_project_route_default_owner_guard,
-- aios#1736): a second owner's default that lists the same phone is refused, also when written
-- in another format; a different phone, a non-default and an inactive route are not. Someone
-- outside the org is refused alike for a taken and a free phone. Synthetic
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
  v_outsider uuid := gen_random_uuid();
  v_phone text;
  v_tenant uuid;
  v_ana_route uuid;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (v_david, 'qa-guard-d-' || v_david || '@example.invalid'),
    (v_ana, 'qa-guard-a-' || v_ana || '@example.invalid'),
    (v_outsider, 'qa-guard-o-' || v_outsider || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK default guard', 'qa-dg-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant, v_david, 'owner'), (v_tenant, v_ana, 'member');
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (v_david, NULL, 'super_admin'), (v_ana, NULL, 'super_admin'), (v_outsider, NULL, 'super_admin');

  -- David's default lists his phone.
  PERFORM pg_temp.qa_sign_in(v_david);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones, is_default)
  VALUES (v_tenant, v_david, 'לילו', 'לילו', 'session_abc123', ARRAY['0521234567'], true);
  RESET ROLE;

  -- A super admin outside the org gets the same refusal whether or not the phone is taken there,
  -- so the guard cannot tell them which phones another org's defaults list.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  FOREACH v_phone IN ARRAY ARRAY['0521234567', '0539876543'] LOOP
    BEGIN
      INSERT INTO public.carmen_project_routes
        (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones, is_default)
      VALUES (v_tenant, v_outsider, 'X' || v_phone, 'X', 'session_abc123', ARRAY[v_phone], true);
      RAISE EXCEPTION 'an outsider''s default in another org must be refused';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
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
