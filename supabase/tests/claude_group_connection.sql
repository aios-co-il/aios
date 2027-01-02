-- A WhatsApp group's own Claude connection (20270101140000_claude_group_connection): only an org
-- admin sets it up, a key opens its own message's group and nothing else, an answer needs the
-- key and comes at most 5 times. A project route takes new groups until the org has a connection, and
-- none after, except a group returned to the project it was moved from
-- (20270101172000_claude_group_chat_return). Synthetic users and orgs inside one transaction that is rolled back; the runs' pg_net requests are rolled back with it.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- Runs the statement as the signed-in user and returns its error, or NULL when it passed.
CREATE FUNCTION pg_temp.qa_error(p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $fn$
BEGIN
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql;
  RESET ROLE;
  RETURN NULL;
EXCEPTION WHEN others THEN
  RESET ROLE;
  RETURN SQLERRM;
END;
$fn$;

-- The one-time key the run received for this request.
CREATE FUNCTION pg_temp.qa_key(p_request uuid)
RETURNS text
LANGUAGE sql
AS $fn$
  SELECT substring(convert_from(q.body, 'UTF8') FROM 'reply_key \\"([0-9a-f]{36})\\"')
  FROM public.claude_group_requests r
  JOIN public.claude_fire_log l ON l.id = r.fire_log_id
  JOIN net.http_request_queue q ON q.id = l.net_request_id
  WHERE r.id = p_request;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_admin uuid := gen_random_uuid();
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_route uuid;
  v_first uuid;
  v_second uuid;
  v_first_key text;
  v_second_key text;
  v_rows integer;
  v_text text;
  v_group constant text := '120363000000000011@g.us';
  v_second_group constant text := '120363000000000012@g.us';
  v_listed constant text := '120363000000000013@g.us';
  v_blocked constant text := '120363000000000014@g.us';
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
  v_save constant text := 'SELECT public.claude_group_connection_save(%L, %L, %L)';
  v_set constant text := 'SELECT public.claude_group_chat_set(%L, %L, %L)';
  v_return constant text := 'SELECT public.claude_group_chat_return(%L, %L)';
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-claude-group-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_admin, v_owner, v_member]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-group-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-group-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_admin, 'admin'), (v_own, v_owner, 'admin'), (v_own, v_member, 'member');
  -- Only a super admin may hold a project route.
  INSERT INTO public.user_roles (user_id, role) VALUES (v_owner, 'super_admin');
  INSERT INTO public.whatsapp_groups (tenant_id, group_chat_id, group_name, is_blocked) VALUES
    (v_own, v_group, 'QA first', false),
    (v_own, v_second_group, 'QA second', false),
    (v_own, v_listed, 'QA listed', false),
    (v_own, v_blocked, 'QA blocked', true);

  -- Without a connection a project takes groups: on insert, from its owner's message, and when its
  -- owner saves it.
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_groups)
  VALUES (v_own, v_owner, 'QA', 'QA', 'session_abc123', ARRAY[v_listed])
  RETURNING id INTO v_route;
  IF NOT public.carmen_project_route_add_group(v_route, v_second_group) THEN
    RAISE EXCEPTION 'a project must take a new group before the org has a connection';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_owner);
  v_text := pg_temp.qa_error(format(
    'UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[%L, %L] WHERE id = %L',
    v_listed, v_group, v_route));
  IF v_text IS NOT NULL
     OR (SELECT allowed_groups FROM public.carmen_project_routes WHERE id = v_route)
        <> ARRAY[v_listed, v_group] THEN
    RAISE EXCEPTION 'the owner must change the project''s groups before the org has a connection: %', v_text;
  END IF;
  UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[v_listed] WHERE id = v_route;

  -- Every table and function is closed to the signed-in and the anonymous, except what an admin
  -- reads and the two setup functions.
  IF has_table_privilege('authenticated', 'public.claude_group_requests', 'SELECT')
     OR has_table_privilege('authenticated', 'public.claude_group_chats', 'INSERT, UPDATE, DELETE')
     OR has_table_privilege('authenticated', 'public.claude_group_connections', 'INSERT, UPDATE, DELETE')
     OR has_table_privilege('anon', 'public.claude_group_chats', 'SELECT')
     OR has_table_privilege('anon', 'public.claude_group_connections', 'SELECT') THEN
    RAISE EXCEPTION 'the group tables must be closed';
  END IF;
  SELECT string_agg(f::text, ', ') INTO v_text
  FROM unnest(ARRAY[
    'public.claude_group_chat_claim(uuid, text)',
    'public.claude_group_fire(jsonb, text)',
    'public.claude_group_request_chat(uuid, text)',
    'public.claude_group_request_work(uuid, text)',
    'public.claude_group_request_reply(uuid, text)']::regprocedure[]) AS f
  WHERE has_function_privilege('authenticated', f, 'EXECUTE')
     OR has_function_privilege('anon', f, 'EXECUTE')
     OR NOT has_function_privilege('service_role', f, 'EXECUTE');
  IF v_text IS NOT NULL THEN
    RAISE EXCEPTION 'must be service role only: %', v_text;
  END IF;
  IF has_function_privilege('anon', 'public.claude_group_connection_save(uuid, text, text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_group_chat_set(uuid, text, boolean)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_group_chat_return(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'setup must be closed to the anonymous';
  END IF;

  -- Without a connection nothing joins and nothing starts.
  IF public.claude_group_chat_claim(v_own, v_group) THEN
    RAISE EXCEPTION 'a group must not join an org without a connection';
  END IF;

  -- Only an admin of the org saves the routine, and only a routine URL.
  PERFORM pg_temp.qa_sign_in(v_member);
  IF pg_temp.qa_error(format(v_save, v_own, v_url, repeat('t', 40))) NOT LIKE '%only an org admin%' THEN
    RAISE EXCEPTION 'a member must not save the connection';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  IF pg_temp.qa_error(format(v_save, v_other, v_url, repeat('t', 40))) NOT LIKE '%only an org admin%' THEN
    RAISE EXCEPTION 'an admin must not save another org''s connection';
  END IF;
  IF pg_temp.qa_error(format(v_save, v_own, 'https://evil.example/fire', repeat('t', 40)))
     NOT LIKE '%not a Claude routine fire URL%' THEN
    RAISE EXCEPTION 'another URL must be refused';
  END IF;
  v_text := pg_temp.qa_error(format(v_save, v_own, v_url, repeat('t', 40)));
  IF v_text IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must save the connection: %', v_text;
  END IF;

  -- Only an admin connects a group; not a blocked one, and not one on someone else's project.
  IF pg_temp.qa_error(format(v_set, v_own, v_blocked, true)) NOT LIKE '%blocked or not registered%' THEN
    RAISE EXCEPTION 'a blocked group must be refused';
  END IF;
  IF pg_temp.qa_error(format(v_set, v_own, v_listed, true)) NOT LIKE '%another user''s project%' THEN
    RAISE EXCEPTION 'a group on another user''s project must be refused';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_member);
  IF pg_temp.qa_error(format(v_set, v_own, v_group, true)) NOT LIKE '%only an org admin%' THEN
    RAISE EXCEPTION 'a member must not connect a group';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  v_text := pg_temp.qa_error(format(v_set, v_own, v_group, true));
  IF v_text IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must connect a group: %', v_text;
  END IF;

  -- A claim adds a new group once, and never one a project lists.
  IF NOT public.claude_group_chat_claim(v_own, v_second_group)
     OR public.claude_group_chat_claim(v_own, v_second_group)
     OR public.claude_group_chat_claim(v_own, v_listed) THEN
    RAISE EXCEPTION 'a claim must add a free group once';
  END IF;

  -- An admin reads the org's groups; a member reads none.
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.claude_group_chats WHERE tenant_id = v_own;
  RESET ROLE;
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'admin: reads % groups, expected 2', v_rows;
  END IF;
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT (SELECT count(*) FROM public.claude_group_chats)
       + (SELECT count(*) FROM public.claude_group_connections) INTO v_rows;
  RESET ROLE;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: reads % rows, expected none', v_rows;
  END IF;

  -- A group that is not connected, or is another org's, starts no run.
  BEGIN
    PERFORM public.claude_group_fire(jsonb_build_object('tenant_id', v_own, 'chat_id', v_listed), 'hi');
    RAISE EXCEPTION 'a group that is not connected must start no run';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%no active connection%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.claude_group_fire(jsonb_build_object('tenant_id', v_other, 'chat_id', v_group), 'hi');
    RAISE EXCEPTION 'another org must not start a run for the group';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%no active connection%' THEN RAISE; END IF;
  END;

  -- Each message gets a key of its own, kept only as a hash, that opens its own group.
  v_first := public.claude_group_fire(jsonb_build_object('tenant_id', v_own, 'chat_id', v_group), 'first');
  v_second := public.claude_group_fire(jsonb_build_object('tenant_id', v_own, 'chat_id', v_second_group), 'second');
  v_first_key := pg_temp.qa_key(v_first);
  v_second_key := pg_temp.qa_key(v_second);
  IF v_first_key IS NULL OR v_second_key IS NULL OR v_first_key = v_second_key THEN
    RAISE EXCEPTION 'each run must receive a key of its own';
  END IF;
  IF EXISTS (SELECT 1 FROM public.claude_group_requests r WHERE r::text LIKE '%' || v_first_key || '%')
     OR EXISTS (SELECT 1 FROM public.claude_fire_log l WHERE l::text LIKE '%' || v_first_key || '%') THEN
    RAISE EXCEPTION 'the key must not be stored';
  END IF;
  IF (SELECT row(tenant_id, group_chat_id) FROM public.claude_group_request_chat(v_first, v_first_key))
     IS DISTINCT FROM row(v_own, v_group) THEN
    RAISE EXCEPTION 'a key must open its own group';
  END IF;
  SELECT (SELECT count(*) FROM public.claude_group_request_chat(v_first, v_second_key))
       + (SELECT count(*) FROM public.claude_group_request_chat(v_first, NULL))
       + (SELECT count(*) FROM public.claude_group_request_reply(v_second, v_first_key)) INTO v_rows;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'another message''s key must open nothing';
  END IF;

  -- A group with no work project hands nothing over.
  IF EXISTS (SELECT 1 FROM public.claude_group_request_work(v_first, v_first_key)) THEN
    RAISE EXCEPTION 'a group without a work project must hand nothing over';
  END IF;

  -- Five answers, to the group itself, and no sixth.
  FOR i IN 1..5 LOOP
    SELECT reply_whatsapp ->> 'chat_id' INTO v_text
    FROM public.claude_group_request_reply(v_first, v_first_key);
    IF v_text IS DISTINCT FROM v_group THEN
      RAISE EXCEPTION 'answer % must go to the group', i;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.claude_group_request_reply(v_first, v_first_key)) THEN
    RAISE EXCEPTION 'a sixth answer must be refused';
  END IF;

  -- An expired request and a disconnected group open nothing.
  UPDATE public.claude_group_requests SET expires_at = now() WHERE id = v_first;
  IF EXISTS (SELECT 1 FROM public.claude_group_request_chat(v_first, v_first_key)) THEN
    RAISE EXCEPTION 'an expired request must open nothing';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  PERFORM pg_temp.qa_error(format(v_set, v_own, v_second_group, false));
  IF EXISTS (SELECT 1 FROM public.claude_group_request_chat(v_second, v_second_key))
     OR EXISTS (SELECT 1 FROM public.claude_group_request_reply(v_second, v_second_key)) THEN
    RAISE EXCEPTION 'a disconnected group must open nothing';
  END IF;

  -- With a connection the project keeps the group it had and takes no other, whoever adds it.
  UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[v_listed], active = true WHERE id = v_route;
  BEGIN
    UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[v_listed, v_second_group] WHERE id = v_route;
    RAISE EXCEPTION 'a project must take no new group';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  PERFORM pg_temp.qa_sign_in(v_owner);
  IF pg_temp.qa_error(format(
    'UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[%L, %L] WHERE id = %L',
    v_listed, v_second_group, v_route)) NOT LIKE '%through the group connection%' THEN
    RAISE EXCEPTION 'the owner must meet the same rule';
  END IF;
  BEGIN
    INSERT INTO public.carmen_project_routes
      (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_groups)
    VALUES (v_own, v_owner, 'QA2', 'QA2', 'session_abc123', ARRAY[v_second_group]);
    RAISE EXCEPTION 'a new project must take no group';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Its owner moves the group in one step.
  PERFORM pg_temp.qa_sign_in(v_owner);
  v_text := pg_temp.qa_error(format(v_set, v_own, v_listed, true));
  IF v_text IS NOT NULL
     OR (SELECT allowed_groups FROM public.carmen_project_routes WHERE id = v_route) <> '{}'
     OR NOT EXISTS (
       SELECT 1 FROM public.claude_group_chats WHERE tenant_id = v_own AND group_chat_id = v_listed) THEN
    RAISE EXCEPTION 'the owner must move the group: %', v_text;
  END IF;

  -- The project it came from does its work: twice per message, with the message as written, and
  -- only for the message's own key.
  v_first := public.claude_group_fire(jsonb_build_object('tenant_id', v_own, 'chat_id', v_listed), 'fix it');
  v_first_key := pg_temp.qa_key(v_first);
  IF EXISTS (SELECT 1 FROM public.claude_group_request_work(v_first, v_second_key)) THEN
    RAISE EXCEPTION 'another message''s key must hand nothing over';
  END IF;
  FOR i IN 1..2 LOOP
    IF (SELECT row(group_chat_id, message, work_route_id) FROM public.claude_group_request_work(v_first, v_first_key))
       IS DISTINCT FROM row(v_listed, 'fix it'::text, v_route) THEN
      RAISE EXCEPTION 'hand-off % must name the group''s message and its project', i;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.claude_group_request_work(v_first, v_first_key)) THEN
    RAISE EXCEPTION 'a third hand-off must be refused';
  END IF;

  -- Only the project's owner returns the group, only one that came from it, and the connection
  -- answers it no more. Another new group stays refused.
  PERFORM pg_temp.qa_sign_in(v_member);
  IF pg_temp.qa_error(format(v_return, v_own, v_listed)) NOT LIKE '%only an org admin%' THEN
    RAISE EXCEPTION 'a member must not return a group';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  IF pg_temp.qa_error(format(v_return, v_own, v_listed)) NOT LIKE '%project of yours%' THEN
    RAISE EXCEPTION 'another admin must not return the group';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_owner);
  IF pg_temp.qa_error(format(v_return, v_other, v_listed)) NOT LIKE '%project of yours%'
     OR pg_temp.qa_error(format(v_return, v_own, v_group)) NOT LIKE '%project of yours%' THEN
    RAISE EXCEPTION 'a group of another org or of no project must not be returned';
  END IF;
  v_text := pg_temp.qa_error(format(v_return, v_own, v_listed));
  IF v_text IS NOT NULL
     OR (SELECT allowed_groups FROM public.carmen_project_routes WHERE id = v_route) <> ARRAY[v_listed]
     OR EXISTS (
       SELECT 1 FROM public.claude_group_chats WHERE tenant_id = v_own AND group_chat_id = v_listed)
     OR EXISTS (SELECT 1 FROM public.claude_group_request_chat(v_first, v_first_key)) THEN
    RAISE EXCEPTION 'the owner must return the group: %', v_text;
  END IF;
  IF pg_temp.qa_error(format(
    'UPDATE public.carmen_project_routes SET allowed_groups = ARRAY[%L, %L] WHERE id = %L',
    v_listed, v_group, v_route)) NOT LIKE '%through the group connection%' THEN
    RAISE EXCEPTION 'the project must still take no other group';
  END IF;
END;
$test$;

ROLLBACK;
