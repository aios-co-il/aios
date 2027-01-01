-- Carmen's memories and WhatsApp sessions are all kept, and each reader gets what their permissions
-- open: screens through the policies, the server through carmen_memory_gate. Synthetic, rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag        text := replace(gen_random_uuid()::text, '-', '');
  v_boss       uuid := gen_random_uuid();
  v_manager    uuid := gen_random_uuid();
  v_campaigner uuid := gen_random_uuid();
  v_outsider   uuid := gen_random_uuid();
  v_super      uuid := gen_random_uuid();
  v_org        uuid;
  v_other_org  uuid;
  v_agency     uuid;
  v_staff      uuid;
  v_client     uuid;
  v_client_two uuid;
  v_group      uuid;
  v_agent      uuid;
  v_chat       uuid;
  v_group_chat uuid;
  v_lesson     uuid;
  v_rule       uuid;
  v_case       record;
  v_seen       text;
  v_gate       record;
  v_statement  text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-memory-gate-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_boss, v_manager, v_campaigner, v_outsider, v_super]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK', 'qa-memory-gate-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-memory-gate-other-' || v_tag) RETURNING id INTO v_other_org;
  INSERT INTO public.agencies (tenant_id, name) VALUES (v_org, 'QA') RETURNING id INTO v_agency;
  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_org, v_agency, 'QA one') RETURNING id INTO v_client;
  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_org, v_agency, 'QA two') RETURNING id INTO v_client_two;
  INSERT INTO public.campaigners (tenant_id, full_name) VALUES (v_org, 'QA') RETURNING id INTO v_staff;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client, v_staff);

  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_org, v_boss, 'owner'), (v_org, v_manager, 'team_manager'),
    (v_org, v_campaigner, 'campaigner'), (v_other_org, v_outsider, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  VALUES (v_boss, 'owner', v_org), (v_manager, 'team_manager', v_org),
    (v_campaigner, 'campaigner', v_org), (v_super, 'super_admin', NULL)
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_active_tenant (user_id, tenant_id)
  VALUES (v_boss, v_org), (v_manager, v_org), (v_campaigner, v_org), (v_outsider, v_other_org)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;
  INSERT INTO public.profiles (id, email, campaigner_id)
  VALUES (v_campaigner, 'qa-memory-gate@example.invalid', v_staff)
  ON CONFLICT (id) DO UPDATE SET campaigner_id = EXCLUDED.campaigner_id;

  INSERT INTO public.ai_agents (tenant_id, name) VALUES (v_org, 'QA') RETURNING id INTO v_agent;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_boss, 'QA private') RETURNING id INTO v_chat;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_boss, 'QA group') RETURNING id INTO v_group_chat;
  INSERT INTO public.whatsapp_groups (tenant_id, group_chat_id, group_name)
  VALUES (v_org, v_tag || '@g.us', 'QA') RETURNING id INTO v_group;
  UPDATE public.clients SET whatsapp_group_id = v_group WHERE id = v_client;

  -- The letter in each title says whose row it is.
  INSERT INTO public.carmen_whatsapp_sessions (tenant_id, chat_id, connection_user_id, ai_conversation_id, sender_name)
  VALUES (v_org, '972500000000@c.us', v_boss::text, v_chat, 'P'),
    (v_org, v_tag || '@g.us', v_boss::text, v_group_chat, 'C');
  INSERT INTO public.carmen_memory_pointers
    (tenant_id, category, subcategory, path, entity_type, entity_id, title, metadata)
  VALUES
    (v_org, 'clients', 'x', 'c1', 'client', v_client, 'C', '{}'),
    (v_org, 'clients', 'x', 'c2', 'client', v_client_two, 'D', '{}'),
    (v_org, 'team', 'x', 't1', 'task', gen_random_uuid()::text, 'C', jsonb_build_object('client_id', v_client)),
    (v_org, 'team', 'x', 't2', 'task', gen_random_uuid()::text, 'U', '{}'),
    (v_org, 'system_map', 'x', 's', 'table', 'clients', 'E', '{}'),
    (v_org, 'learned_facts', 'x', 'f', 'client', v_client, 'P', jsonb_build_object('session_id', v_chat)),
    (v_org, 'learned_facts', 'x', 'g', 'session', 'x', 'C', jsonb_build_object('session_id', v_group_chat)),
    (v_org, 'what_worked', 'x', 'u', 'lesson', 'x', 'U', jsonb_build_object('session_id', 'not recorded'));
  INSERT INTO public.carmen_memory_pointers
    (tenant_id, category, subcategory, path, entity_type, entity_id, title, metadata)
  VALUES (v_org, 'instructions', 'x', 'i', 'instruction', 'i', 'P', jsonb_build_object('session_id', v_chat))
  RETURNING id INTO v_lesson;
  INSERT INTO public.carmen_memory_episodes (tenant_id, session_ref, topic, summary)
  VALUES (v_org, v_chat::text, 'P', 'x'), (v_org, v_group_chat::text, 'C', 'x'), (v_org, NULL, 'U', 'x');
  INSERT INTO public.carmen_memory_episodes (tenant_id, topic, summary, participants)
  VALUES (v_org, 'P', 'x', jsonb_build_object('user_id', v_boss)),
    (v_org, 'C', 'x', jsonb_build_object('user_id', v_boss, 'conversation_id', v_group_chat)),
    -- A WhatsApp turn names its chat and no conversation: the client's group, and a group of no client.
    (v_org, 'C', 'x', jsonb_build_object('user_id', v_boss, 'conversation_id', NULL, 'chat_id', v_tag || '@g.us')),
    (v_org, 'P', 'x', jsonb_build_object('user_id', v_boss, 'chat_id', 'none@g.us'));
  INSERT INTO public.agent_memory (tenant_id, agent_id, title, metadata)
  VALUES (v_org, v_agent, 'U', '{}'), (v_org, v_agent, 'P', jsonb_build_object('user_id', v_boss)),
    (v_org, v_agent, 'C', jsonb_build_object('user_id', v_boss, 'chat_id', v_tag || '@g.us')),
    (v_org, v_agent, 'U', '{"user_id": "system"}');
  -- One instruction, kept in both stores.
  INSERT INTO public.ai_memory (tenant_id, user_id, category, key, content)
  VALUES (v_org, v_boss, 'instructions', 'tone', 'x'), (v_org, NULL, 'instructions', 'old', 'x');
  INSERT INTO public.agent_memory (tenant_id, agent_id, category, title, metadata)
  VALUES (v_org, v_agent, 'instructions', 'P', jsonb_build_object('user_id', v_boss, 'key', 'tone'))
  RETURNING id INTO v_rule;
  IF (SELECT string_agg(key || '=' || audience, ',' ORDER BY key) FROM public.ai_memory WHERE tenant_id = v_org)
    <> 'old=unassigned,tone=owner' THEN
    RAISE EXCEPTION 'an instruction is not its person''s own';
  END IF;

  -- A direct chat is the client's only when the number is clearly the client's and not the team's.
  UPDATE public.clients SET phone = '0500000001' WHERE id = v_client;
  INSERT INTO public.campaigners (tenant_id, full_name, phone) VALUES (v_org, 'QA staff', '0500000002');
  INSERT INTO public.client_contacts (tenant_id, client_id, contact_name, phone)
  VALUES (v_org, v_client, 'QA', '0500000002');
  IF public.carmen_chat_client_id(v_org, '972500000001@c.us') IS DISTINCT FROM v_client
    OR public.carmen_chat_client_id(v_org, '972500000002@c.us') IS NOT NULL THEN
    RAISE EXCEPTION 'a direct chat is tied to the wrong side';
  END IF;

  -- A group opens its one client's memories and nothing else.
  SELECT * INTO v_gate FROM public.carmen_group_memory_gate(v_org, v_tag || '@g.us');
  IF v_gate.audiences <> ARRAY[]::text[] OR v_gate.client_ids <> ARRAY[v_client] THEN
    RAISE EXCEPTION 'the client group opens %', v_gate;
  END IF;
  FOR v_gate IN
    SELECT g.* FROM (VALUES (v_org, 'none@g.us'), (v_other_org, v_tag || '@g.us'), (v_org, '972500000001@c.us'))
      AS chat(org, id) CROSS JOIN LATERAL public.carmen_group_memory_gate(chat.org, chat.id) AS g
  LOOP
    IF v_gate.audiences <> ARRAY[]::text[] OR v_gate.client_ids <> ARRAY[]::uuid[] THEN
      RAISE EXCEPTION 'a chat that is not a client group opens %', v_gate;
    END IF;
  END LOOP;

  -- Who reads what: C and D the two clients, P the boss's private memory,
  -- U private with no recorded person, E everyone; for pointers, episodes, agent memories and
  -- sessions in turn. Before and after preparing the access.
  FOR v_case IN
    SELECT * FROM (VALUES
      ('owner', v_boss, 'CDEP/CP/CP/CP'), ('team manager', v_manager, 'E///'),
      ('campaigner', v_campaigner, 'CE/C/C/C'), ('member of another org', v_outsider, '///'),
      ('super admin', v_super, 'CDEPU/CPU/CPU/CP')
    ) AS t(who, user_id, reads) CROSS JOIN (VALUES (false), (true)) AS p(prepared)
    ORDER BY p.prepared
  LOOP
    IF v_case.prepared THEN
      PERFORM public.carmen_memory_access_prepare();
    END IF;
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_case.user_id, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT concat_ws('/',
      (SELECT coalesce(string_agg(DISTINCT title, '' ORDER BY title), '') FROM public.carmen_memory_pointers WHERE tenant_id = v_org),
      (SELECT coalesce(string_agg(DISTINCT topic, '' ORDER BY topic), '') FROM public.carmen_memory_episodes WHERE tenant_id = v_org),
      (SELECT coalesce(string_agg(DISTINCT title, '' ORDER BY title), '') FROM public.agent_memory WHERE tenant_id = v_org),
      (SELECT coalesce(string_agg(DISTINCT sender_name, '' ORDER BY sender_name), '') FROM public.carmen_whatsapp_sessions WHERE tenant_id = v_org)
    ) INTO v_seen;
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);
    IF v_seen IS DISTINCT FROM v_case.reads THEN
      RAISE EXCEPTION '% reads %, not % (prepared: %)', v_case.who, v_seen, v_case.reads, v_case.prepared;
    END IF;
  END LOOP;

  -- A prepared answer is used while nothing changed. This transaction's own changes always count as
  -- unseen, so they are dropped from the log and the prepared row is marked to tell it apart.
  DELETE FROM public.carmen_memory_access_changes WHERE changed_in = pg_current_xact_id();
  UPDATE public.carmen_memory_access SET audiences = ARRAY['prepared']
  WHERE user_id = v_campaigner AND tenant_id = v_org;
  SELECT * INTO v_gate FROM public.carmen_memory_gate(v_campaigner, v_org);
  IF v_gate.audiences <> ARRAY['prepared'] OR v_gate.client_ids <> ARRAY[v_client] THEN
    RAISE EXCEPTION 'the gate does not use the prepared answer: %', v_gate;
  END IF;

  -- A person taken off a client loses it at once, before anything is prepared again.
  DELETE FROM public.client_team WHERE client_id = v_client;
  SELECT * INTO v_gate FROM public.carmen_memory_gate(v_campaigner, v_org);
  IF v_gate.client_ids <> ARRAY[]::uuid[] THEN
    RAISE EXCEPTION 'a campaigner taken off a client still reads it';
  END IF;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client_two, v_staff);
  SELECT * INTO v_gate FROM public.carmen_memory_gate(v_campaigner, v_org);
  IF v_gate.client_ids <> ARRAY[v_client_two] THEN
    RAISE EXCEPTION 'a campaigner does not read a client they were just given';
  END IF;
  DELETE FROM public.tenant_users WHERE user_id = v_manager AND tenant_id = v_org;
  SELECT * INTO v_gate FROM public.carmen_memory_gate(v_manager, v_org);
  IF v_gate.audiences <> ARRAY[]::text[] THEN
    RAISE EXCEPTION 'someone who left the organization still reads %', v_gate.audiences;
  END IF;

  -- Signed in, the gate answers only about the caller.
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_campaigner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT * INTO v_gate FROM public.carmen_memory_gate(v_boss, v_org);
  IF v_gate.audiences <> ARRAY[]::text[] THEN
    RAISE EXCEPTION 'a member reads another member''s access';
  END IF;

  -- Nobody signed in writes memories, moves a session to another chat, or shares what is not theirs.
  RESET ROLE;
  FOREACH v_statement IN ARRAY ARRAY[
    format('INSERT INTO public.agent_memory (tenant_id, agent_id, title) VALUES (%L, %L, ''x'')', v_org, v_agent),
    format('UPDATE public.agent_memory SET title = ''x'' WHERE tenant_id = %L', v_org),
    format('UPDATE public.carmen_memory_pointers SET audience = ''everyone'' WHERE id = %L', v_lesson),
    format('UPDATE public.carmen_whatsapp_sessions SET client_id = NULL WHERE tenant_id = %L', v_org),
    format('SELECT public.carmen_memory_share(%L, true)', v_lesson),
    'SELECT count(*) FROM public.carmen_memory_access',
    format('SELECT public.carmen_memory_access_live(%L, %L)', v_boss, v_org)
  ] LOOP
    BEGIN
      SET LOCAL ROLE authenticated;
      EXECUTE v_statement;
      RAISE EXCEPTION 'a campaigner ran: %', v_statement;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL; -- expected; the subtransaction also restores the role
    END;
  END LOOP;

  -- The person a lesson came from opens it to everyone and closes it again.
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_boss, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  IF public.carmen_memory_share(v_lesson, true) <> 'everyone'
    OR public.carmen_memory_share(v_lesson, false) <> 'owner' THEN
    RAISE EXCEPTION 'sharing a lesson does not open and close it';
  END IF;
  PERFORM public.carmen_memory_share(v_rule, true);
  RESET ROLE;
  IF (SELECT audience FROM public.ai_memory WHERE tenant_id = v_org AND key = 'tone') <> 'everyone' THEN
    RAISE EXCEPTION 'opening an instruction leaves its other copy closed';
  END IF;
  -- Editing it closes both copies in the same write.
  UPDATE public.ai_memory SET content = 'other words' WHERE tenant_id = v_org AND key = 'tone';
  IF (SELECT audience FROM public.ai_memory WHERE tenant_id = v_org AND key = 'tone') <> 'owner'
    OR (SELECT audience FROM public.agent_memory WHERE id = v_rule) <> 'owner' THEN
    RAISE EXCEPTION 'an edited instruction stays open in one of its copies';
  END IF;
  PERFORM set_config('request.jwt.claims', '', true);

  -- A shared lesson stays shared when it is learned again.
  UPDATE public.carmen_memory_pointers SET audience = 'everyone' WHERE id = v_lesson;
  UPDATE public.carmen_memory_pointers SET metadata = metadata || '{"again": true}' WHERE id = v_lesson;
  IF (SELECT audience FROM public.carmen_memory_pointers WHERE id = v_lesson) <> 'everyone' THEN
    RAISE EXCEPTION 'a shared lesson closed when it was saved again';
  END IF;
  -- New words were not what its person opened.
  UPDATE public.carmen_memory_pointers SET summary = 'other words' WHERE id = v_lesson;
  IF (SELECT audience FROM public.carmen_memory_pointers WHERE id = v_lesson) <> 'owner' THEN
    RAISE EXCEPTION 'a shared lesson stayed open with new words';
  END IF;

  -- A visitor who is not signed in has no access, to the tables or the search functions.
  FOREACH v_statement IN ARRAY ARRAY[
    'public.carmen_memory_pointers', 'public.carmen_memory_episodes', 'public.agent_memory',
    'public.ai_memory', 'public.carmen_whatsapp_sessions', 'public.carmen_memory_access'
  ] LOOP
    IF has_table_privilege('anon', v_statement, 'SELECT, INSERT, UPDATE, DELETE') THEN
      RAISE EXCEPTION 'anon reaches %', v_statement;
    END IF;
  END LOOP;
  IF EXISTS (
    SELECT 1 FROM pg_proc AS p CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(name)
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('kb_match_pointers', 'match_agent_memory')
      AND has_function_privilege(r.name, p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'memory search runs for a browser user';
  END IF;

  RAISE NOTICE 'carmen_memory_gate: all checks passed';
END;
$test$;

ROLLBACK;
