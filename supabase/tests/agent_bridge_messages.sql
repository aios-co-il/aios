-- Bridge RPCs: delivery, read-once, tenant isolation and grants, with synthetic rows; every write rolls back.
BEGIN;
DO $test$
DECLARE
  t1 uuid; t2 uuid; u1 uuid := gen_random_uuid();
  sent jsonb; first jsonb; second jsonb; other jsonb; blocked boolean := false;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (u1, 'qa-bridge-' || u1 || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK bridge 1', 'qa-bridge-' || gen_random_uuid()) RETURNING id INTO t1;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK bridge 2', 'qa-bridge-' || gen_random_uuid()) RETURNING id INTO t2;
  INSERT INTO public.tenant_users (tenant_id, user_id) VALUES (t1, u1), (t2, u1);

  sent := public.bridge_send(t1, u1, 'claude', 'grok', 'hello', NULL);
  IF sent->>'to' <> 'grok' THEN RAISE EXCEPTION 'send did not address grok'; END IF;

  other := public.bridge_poll(t2, u1, 'grok', 20);
  IF jsonb_array_length(other) <> 0 THEN RAISE EXCEPTION 'another tenant read the message'; END IF;
  other := public.bridge_poll(t1, u1, 'claude', 20);
  IF jsonb_array_length(other) <> 0 THEN RAISE EXCEPTION 'wrong inbox read the message'; END IF;

  first := public.bridge_poll(t1, u1, 'grok', 20);
  IF jsonb_array_length(first) <> 1 OR first->0->>'body' <> 'hello' THEN RAISE EXCEPTION 'grok did not get the message'; END IF;
  second := public.bridge_poll(t1, u1, 'grok', 20);
  IF jsonb_array_length(second) <> 0 THEN RAISE EXCEPTION 'message delivered twice'; END IF;

  BEGIN
    PERFORM public.bridge_send(t1, u1, 'claude', 'claude', 'self', NULL);
  EXCEPTION WHEN OTHERS THEN blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'sending to yourself was allowed'; END IF;

  sent := public.bridge_send(t1, u1, 'codex', 'claude', 'from codex', NULL);
  first := public.bridge_poll(t1, u1, 'claude', 20);
  IF jsonb_array_length(first) <> 1 OR first->0->>'from' <> 'codex' THEN RAISE EXCEPTION 'codex message not delivered to claude'; END IF;

  sent := public.bridge_send(t1, u1, 'claude', 'codex', 'do it', NULL, 'task');
  first := public.bridge_poll(t1, u1, 'codex', 20);
  IF first->0->>'kind' <> 'task' THEN RAISE EXCEPTION 'task kind not kept'; END IF;
  blocked := false;
  BEGIN
    PERFORM public.bridge_send(t1, u1, 'claude', 'codex', 'bad', NULL, 'order');
  EXCEPTION WHEN OTHERS THEN blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'unknown kind was allowed'; END IF;

  IF has_function_privilege('authenticated', 'public.bridge_poll(uuid,uuid,text,integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.bridge_send(uuid,uuid,text,text,text,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'bridge RPCs are executable by client roles';
  END IF;
  RAISE NOTICE 'agent_bridge_messages: all checks passed';
END
$test$;
ROLLBACK;
