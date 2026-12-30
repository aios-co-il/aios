-- Rollback test for the team_memory_* functions (20261215130000, cap raised in 20261229140000):
-- tenant scoping, the item cap and what counts against it, full reads, and grants.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_res jsonb;
  v_i integer;
  v_max integer := public.carmen_shared_memory_max_items();
  v_project text;
  v_message text;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_owner, 'qa-team-memory-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA TM A', 'qa-tma-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA TM B', 'qa-tmb-' || v_tag) RETURNING id INTO v_tenant_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant_a, v_owner, 'member');

  v_res := public.team_memory_write(v_tenant_a, v_owner, 'long', 'rule.one', 'Keep it simple', 'cto');
  IF (v_res ->> 'saved')::boolean IS NOT TRUE OR v_res ->> 'source' <> 'cto' THEN
    RAISE EXCEPTION 'expected saved cto item, got %', v_res;
  END IF;

  BEGIN
    PERFORM public.team_memory_read(v_tenant_b, v_owner);
    RAISE EXCEPTION 'a user outside tenant B must not read it';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  IF v_max <= 60 THEN
    RAISE EXCEPTION 'the cap must be above the 60 items that filled it, got %', v_max;
  END IF;

  FOR v_i IN 1..v_max - 1 LOOP
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'medium', 'item.' || v_i, 'v' || v_i, 'cursor');
  END LOOP;

  BEGIN
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'item.overflow', 'too many', 'lilo');
    RAISE EXCEPTION 'an item over the cap must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%already has ' || v_max || ' items%' THEN
      RAISE EXCEPTION 'a full memory must be refused by name, got %', v_message;
    END IF;
  END;

  -- A project's own write has the same cap.
  v_project := 'chan_qa' || v_tag;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id)
  VALUES (v_tenant_a, v_owner, 'לילו', 'לילו', 'session_abc123', v_project);
  BEGIN
    PERFORM public.claude_project_remember(v_project, 'short', 'item.overflow', 'too many');
    RAISE EXCEPTION 'a project must not write over the cap';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%already has ' || v_max || ' items%' THEN
      RAISE EXCEPTION 'a full memory must refuse a project by name, got %', v_message;
    END IF;
  END;

  -- A read returns every item, the oldest rule included.
  v_res := public.team_memory_read(v_tenant_a, v_owner);
  IF jsonb_array_length(v_res) <> v_max OR NOT v_res @> '[{"key": "rule.one"}]' THEN
    RAISE EXCEPTION 'a full memory must be read whole, got % items', jsonb_array_length(v_res);
  END IF;

  -- Finishing one item frees its place, although its outcome stays for 36 hours.
  UPDATE public.carmen_shared_memory SET key = 'open.item-1'
  WHERE tenant_id = v_tenant_a AND user_id = v_owner AND key = 'item.1';
  PERFORM public.team_memory_finish(v_tenant_a, v_owner, 'item-1', 'done', 'cto');
  PERFORM public.claude_project_remember(v_project, 'medium', 'open.next', 'next');
  PERFORM public.team_memory_finish(v_tenant_a, v_owner, 'next', 'done', 'cto');
  PERFORM public.team_memory_write(v_tenant_a, v_owner, 'medium', 'open.after', 'after', 'lilo');

  IF has_function_privilege('authenticated', 'public.team_memory_write(uuid,uuid,text,text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.team_memory_read(uuid,uuid,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_project_remember(text,text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.carmen_shared_memory_max_items()', 'EXECUTE') THEN
    RAISE EXCEPTION 'a signed-in user must not call the memory functions';
  END IF;

  RAISE NOTICE 'team_memory_rpc: all checks passed';
END
$test$;

ROLLBACK;
