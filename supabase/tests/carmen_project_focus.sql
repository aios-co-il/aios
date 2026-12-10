-- aios#1624 (20261209143000_carmen_project_focus): a chat's project row is service only, so a
-- signed-in user reads and writes none, and removing the route ends the chat's project.
-- Synthetic user, tenant and route inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_user uuid := gen_random_uuid();
  v_tenant uuid;
  v_route uuid;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_user, 'qa-project-focus-' || v_user || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK project focus', 'qa-pf-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_user, 'owner');
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
  VALUES (v_tenant, v_user, 'לילו', 'לילו', 'session_qa' || v_tag) RETURNING id INTO v_route;
  INSERT INTO public.carmen_project_focus (tenant_id, chat_key, route_id)
  VALUES (v_tenant, 'whatsapp:972521234567', v_route);

  -- A signed-in user, even the route's owner, reads none.
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT count(*) INTO v_rows FROM public.carmen_project_focus;
    RAISE EXCEPTION 'authenticated read carmen_project_focus (% rows)', v_rows;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RESET ROLE;

  -- Removing the route ends the chat's project.
  DELETE FROM public.carmen_project_routes WHERE id = v_route;
  SELECT count(*) INTO v_rows FROM public.carmen_project_focus WHERE tenant_id = v_tenant;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'focus kept after its route was removed (% rows)', v_rows;
  END IF;

  RAISE NOTICE 'carmen_project_focus: ok';
END;
$test$;

ROLLBACK;
