-- Carmen → Claude projects (20261206190000_carmen_project_routes, aios#1624): only a super
-- admin writes routes, only for their own user; nobody else reads them; requests and the reply
-- function stay service-only; the worker queue takes project messages. Synthetic users and
-- tenants inside one transaction that is rolled back. A refused message is parked and sent
-- when the route moves.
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
  v_other_admin uuid := gen_random_uuid();
  v_owner uuid := gen_random_uuid();
  v_tenant uuid;
  v_route uuid;
  v_conversation uuid;
  v_rows integer;
  v_request uuid;
  v_second uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-project-route-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_admin, v_other_admin, v_owner]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK projects', 'qa-pr-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_admin, 'owner'),
    (v_tenant, v_other_admin, 'owner'),
    (v_tenant, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES
    (v_admin, NULL, 'super_admin'),
    (v_other_admin, NULL, 'super_admin');

  -- A super admin adds a route for their own user.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones)
  VALUES (v_tenant, v_admin, 'PA', 'PA', 'session_abc123', ARRAY['0521234567'])
  RETURNING id INTO v_route;

  -- The same word in another case is the same route.
  BEGIN
    INSERT INTO public.carmen_project_routes
      (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
    VALUES (v_tenant, v_admin, 'pa', 'PA2', 'session_abc123');
    RAISE EXCEPTION 'a second PA route for the same user must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Not for another user: a route speaks as its owner inside their projects.
  BEGIN
    INSERT INTO public.carmen_project_routes
      (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
    VALUES (v_tenant, v_owner, 'CTO', 'CTO', 'session_abc123');
    RAISE EXCEPTION 'a super admin adding a route for another user must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- An org owner who is not a super admin adds no route, even their own.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.carmen_project_routes
      (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
    VALUES (v_tenant, v_owner, 'CTO', 'CTO', 'session_abc123');
    RAISE EXCEPTION 'owner: adding a route must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  SELECT count(*) INTO v_rows FROM public.carmen_project_routes;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'owner: reads % routes, expected none', v_rows;
  END IF;
  RESET ROLE;

  -- Another super admin neither reads nor changes the route.
  PERFORM pg_temp.qa_sign_in(v_other_admin);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.carmen_project_routes;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'other super admin: reads % routes, expected none', v_rows;
  END IF;
  UPDATE public.carmen_project_routes SET cloud_session_id = 'session_evil' WHERE id = v_route;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'other super admin: changed the route';
  END IF;
  RESET ROLE;

  -- The owner of the route cannot hand it to another user.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.carmen_project_routes SET owner_user_id = v_owner WHERE id = v_route;
    RAISE EXCEPTION 'moving a route to another user must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Requests are service-only, and so is the reply function.
  BEGIN
    PERFORM count(*) FROM public.carmen_project_requests;
    RAISE EXCEPTION 'authenticated: reading project requests must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.claude_project_reply(gen_random_uuid(), 'hi');
    RAISE EXCEPTION 'authenticated: claude_project_reply must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- The reply function refuses a request that does not exist, before any call.
  BEGIN
    PERFORM public.claude_project_reply(gen_random_uuid(), 'hi');
    RAISE EXCEPTION 'claude_project_reply: an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'claude_project_reply: request % not found' THEN
      RAISE;
    END IF;
  END;

  -- A route lists groups by their WhatsApp chat id only.
  UPDATE public.carmen_project_routes
  SET allowed_groups = ARRAY['120363000000000001@g.us']
  WHERE id = v_route;
  BEGIN
    UPDATE public.carmen_project_routes
    SET allowed_groups = ARRAY['972521234567@c.us']
    WHERE id = v_route;
    RAISE EXCEPTION 'a private chat id must be refused as a group';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- The owner brings a group: it is added once, and one the org already lists is not.
  IF has_function_privilege('authenticated', 'public.carmen_project_route_add_group(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'carmen_project_route_add_group must be service_role only';
  END IF;
  IF NOT public.carmen_project_route_add_group(v_route, '120363000000000002@g.us') THEN
    RAISE EXCEPTION 'a new group must join the route';
  END IF;
  IF public.carmen_project_route_add_group(v_route, '120363000000000002@g.us')
     OR public.carmen_project_route_add_group(v_route, '120363000000000001@g.us') THEN
    RAISE EXCEPTION 'a group the org already lists must not be added again';
  END IF;
  IF (SELECT allowed_groups FROM public.carmen_project_routes WHERE id = v_route)
     <> ARRAY['120363000000000001@g.us', '120363000000000002@g.us'] THEN
    RAISE EXCEPTION 'the route must list each group once';
  END IF;

  -- The worker's queue takes project messages.
  INSERT INTO public.ai_conversations (tenant_id, user_id, title, messages)
  VALUES (v_tenant, v_admin, 'QA', '[]'::jsonb) RETURNING id INTO v_conversation;
  INSERT INTO public.claude_session_messages
    (tenant_id, conversation_id, cloud_session_id, via, status, prompt)
  VALUES (v_tenant, v_conversation, 'session_abc123', 'project', 'queued', 'hi');

  -- A replaced coordinator takes its route over (20261206230000_claude_project_attach).
  RESET ROLE;
  PERFORM public.claude_project_attach(v_route, 'session_newCoordinator1');
  IF (SELECT cloud_session_id FROM public.carmen_project_routes WHERE id = v_route)
      <> 'session_newCoordinator1' THEN
    RAISE EXCEPTION 'attach must point the route at the new session';
  END IF;
  BEGIN
    PERFORM public.claude_project_attach(v_route, '--resume x');
    RAISE EXCEPTION 'attach must refuse a value that is not a session id';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'claude_project_attach:%' THEN RAISE; END IF;
  END;
  IF has_function_privilege('authenticated',
      'public.claude_project_attach(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'attach must stay service-only';
  END IF;

  -- A new coordinator takes over every route of its project
  -- (20261207140000_carmen_project_route_follows_project).
  UPDATE public.carmen_project_routes
  SET claude_project_id = 'chan_qaProject1' WHERE id = v_route;
  -- Each call is its own statement: a check in the same statement would read the row as it was.
  v_rows := (public.claude_project_follow('chan_qaProject1', 'cse_nextCoordinator1')->>'moved')::int;
  IF v_rows <> 1
      OR (SELECT cloud_session_id FROM public.carmen_project_routes WHERE id = v_route)
        <> 'session_nextCoordinator1' THEN
    RAISE EXCEPTION 'follow must point the project''s route at the new session';
  END IF;
  v_rows := (public.claude_project_follow('chan_qaProject1', 'session_nextCoordinator1')->>'moved')::int;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'follow must not rewrite a route that already points at the session';
  END IF;
  v_rows := (public.claude_project_follow('chan_otherProject', 'session_stranger1')->>'moved')::int;
  IF v_rows <> 0
      OR (SELECT cloud_session_id FROM public.carmen_project_routes WHERE id = v_route)
        <> 'session_nextCoordinator1' THEN
    RAISE EXCEPTION 'follow must leave another project''s routes alone';
  END IF;
  BEGIN
    PERFORM public.claude_project_follow('chan_qaProject1', '--resume x');
    RAISE EXCEPTION 'follow must refuse a value that is not a session id';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'claude_project_follow:%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.carmen_project_routes
    SET claude_project_id = 'https://claude.ai' WHERE id = v_route;
    RAISE EXCEPTION 'a route must refuse a project id that is not chan_…';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- A route's symbol is one short emoji, never text that would break the reply header.
  UPDATE public.carmen_project_routes SET emoji = '🛠️' WHERE id = v_route;
  BEGIN
    UPDATE public.carmen_project_routes SET emoji = '*CTO*' WHERE id = v_route;
    RAISE EXCEPTION 'a route must refuse a symbol with header characters';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  IF has_function_privilege('authenticated',
      'public.claude_project_follow(text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'follow must stay service-only';
  END IF;

  -- A message the replaced session refused is parked, and sent once the route moves
  -- (20261208090000_carmen_project_parked_requests).
  INSERT INTO public.carmen_project_requests
    (tenant_id, route_id, user_id, conversation_id, channel)
  VALUES (v_tenant, v_route, v_admin, v_conversation, 'app')
  RETURNING id INTO v_request;
  IF NOT public.carmen_project_park_request(v_tenant, v_request, 'parked hi', 'refused') THEN
    RAISE EXCEPTION 'the first refusal on a healthy route must alert the owner';
  END IF;
  INSERT INTO public.carmen_project_requests
    (tenant_id, route_id, user_id, conversation_id, channel)
  VALUES (v_tenant, v_route, v_admin, v_conversation, 'app')
  RETURNING id INTO v_second;
  IF public.carmen_project_park_request(v_tenant, v_second, 'parked again', 'refused') THEN
    RAISE EXCEPTION 'a second refusal in the same spell must not alert again';
  END IF;
  IF (SELECT session_failed_at FROM public.carmen_project_routes WHERE id = v_route) IS NULL THEN
    RAISE EXCEPTION 'a refusal must mark the route''s session as failed';
  END IF;

  PERFORM public.claude_project_follow('chan_qaProject1', 'session_liveCoordinator1');
  SELECT count(*) INTO v_rows FROM public.claude_session_messages
  WHERE cloud_session_id = 'session_liveCoordinator1' AND status = 'queued'
    AND via = 'project' AND prompt IN ('parked hi', 'parked again');
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'moving the route must queue both parked requests, queued %', v_rows;
  END IF;
  SELECT count(*) INTO v_rows FROM public.carmen_project_requests
  WHERE id IN (v_request, v_second) AND status = 'sent' AND parked_prompt IS NULL;
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'redelivered requests must be marked sent with the prompt cleared';
  END IF;
  IF (SELECT session_failed_at FROM public.carmen_project_routes WHERE id = v_route) IS NOT NULL THEN
    RAISE EXCEPTION 'moving the route must clear its failure mark';
  END IF;

  -- Moving again sends nothing twice.
  PERFORM public.claude_project_follow('chan_qaProject1', 'session_laterCoordinator1');
  SELECT count(*) INTO v_rows FROM public.claude_session_messages
  WHERE cloud_session_id = 'session_laterCoordinator1';
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'a request already redelivered must not be sent again';
  END IF;
  IF has_function_privilege('authenticated',
      'public.carmen_project_park_request(uuid, uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'park must stay service-only';
  END IF;
END;
$test$;

ROLLBACK;
