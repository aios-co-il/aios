-- Rollback test for 20270101165000_shared_memory_room_for_talks (aios#2679): at the item cap a
-- finished conversation's summary takes the place of the owner's oldest short summary, and nothing
-- else leaves: no lasting item, no summary that holds a request, no other user's or org's item.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_max integer := public.carmen_shared_memory_max_items();
  v_before text[];
  v_after text[];
  v_message text;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_owner, 'qa-memory-room-' || v_tag || '@example.invalid'),
    (v_other, 'qa-memory-room-other-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA MR A', 'qa-mra-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA MR B', 'qa-mrb-' || v_tag) RETURNING id INTO v_tenant_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant_a, v_owner, 'member'), (v_tenant_b, v_owner, 'member'),
    (v_tenant_a, v_other, 'member');

  -- The owner is at the cap with two short summaries. The oldest items of all must stay: what the
  -- owner asked to remember, a summary with a request, an agent's short note, and older summaries
  -- of another org and another user.
  INSERT INTO public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, expires_at, updated_at)
  VALUES
    (v_tenant_a, v_owner, 'long', 'said.rule', 'x', 'lilo', NULL, now() - interval '30 hours'),
    (v_tenant_a, v_owner, 'medium', 'talk.asked', 'x', 'lilo', now() + interval '9 days', now() - interval '29 hours'),
    (v_tenant_a, v_owner, 'short', 'note.agent', 'x', 'cto', now() + interval '8 hours', now() - interval '28 hours'),
    (v_tenant_a, v_owner, 'short', 'talk.old', 'x', 'lilo', now() + interval '16 hours', now() - interval '20 hours'),
    (v_tenant_a, v_owner, 'short', 'talk.newer', 'x', 'lilo', now() + interval '26 hours', now() - interval '10 hours'),
    (v_tenant_b, v_owner, 'short', 'talk.org-b', 'x', 'lilo', now() + interval '6 hours', now() - interval '30 hours'),
    (v_tenant_a, v_other, 'short', 'talk.other', 'x', 'lilo', now() + interval '6 hours', now() - interval '30 hours');
  INSERT INTO public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, expires_at)
  SELECT v_tenant_a, v_owner, 'medium', 'item.' || n, 'x', 'cursor', now() + interval '9 days'
  FROM generate_series(1, v_max - 5) n;

  -- Another kind of item is still refused, and makes no summary leave.
  BEGIN
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'note.new', 'x', 'lilo');
    RAISE EXCEPTION 'an item that is not a summary must be refused at the cap';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%already has ' || v_max || ' items%' THEN
      RAISE EXCEPTION 'a full memory must be refused by name, got %', v_message;
    END IF;
  END;

  -- Telling a talk again replaces its own item and removes no other.
  PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'talk.newer', 'went on', 'lilo');

  SELECT array_agg(key ORDER BY key) INTO v_before
  FROM public.carmen_shared_memory WHERE user_id IN (v_owner, v_other);
  IF array_length(v_before, 1) <> v_max + 2 THEN
    RAISE EXCEPTION 'a refused write and a retold talk must remove nothing, got % items',
      array_length(v_before, 1);
  END IF;

  -- A new summary is saved in the place of the oldest short one, and of that one alone.
  PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'talk.new', 'x', 'lilo');
  SELECT array_agg(key ORDER BY key) INTO v_after
  FROM public.carmen_shared_memory WHERE user_id IN (v_owner, v_other);
  IF v_after <> (
    SELECT array_agg(k ORDER BY k)
    FROM unnest(array_remove(v_before, 'talk.old') || 'talk.new'::text) k
  ) THEN
    RAISE EXCEPTION 'only talk.old may leave for talk.new, left: %',
      ARRAY(SELECT unnest(v_before) EXCEPT SELECT unnest(v_after));
  END IF;

  -- Over the cap by one, with a single short summary left, there is no room: the new summary is
  -- refused and the short one is not lost.
  UPDATE public.carmen_shared_memory SET scope = 'medium'
  WHERE tenant_id = v_tenant_a AND user_id = v_owner AND key = 'talk.newer';
  INSERT INTO public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, expires_at)
  VALUES (v_tenant_a, v_owner, 'medium', 'item.extra', 'x', 'cursor', now() + interval '9 days');
  BEGIN
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'talk.last', 'x', 'lilo');
    RAISE EXCEPTION 'a summary must not push out an item that is kept';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%already has ' || v_max || ' items%' THEN
      RAISE EXCEPTION 'a full memory must be refused by name, got %', v_message;
    END IF;
  END;
  SELECT array_agg(key ORDER BY key) INTO v_before
  FROM public.carmen_shared_memory WHERE user_id IN (v_owner, v_other);
  IF array_remove(v_before, 'item.extra') <> v_after THEN
    RAISE EXCEPTION 'a refused summary must remove nothing, left: %',
      ARRAY(SELECT unnest(v_after) EXCEPT SELECT unnest(v_before));
  END IF;

  IF has_function_privilege('authenticated', 'public.team_memory_write(uuid,uuid,text,text,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.team_memory_write(uuid,uuid,text,text,text,text)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.team_memory_write(uuid,uuid,text,text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may call team_memory_write';
  END IF;

  RAISE NOTICE 'shared_memory_room_for_talks: all checks passed';
END
$test$;

ROLLBACK;
