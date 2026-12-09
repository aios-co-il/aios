-- Carmen shared memory (20261209100000_carmen_shared_memory, aios#1710): a project saves items
-- for its route's owner with claude_project_remember, the same key replaces the item, each scope
-- gets its expiry, bad input is refused by name, forget deletes, and only the owner reads their
-- items; the functions stay service-only. Synthetic users and tenants; rolled back.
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
  v_project text := 'chan_qa' || v_tag;
  v_owner uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_tenant uuid;
  v_result jsonb;
  v_rows integer;
  v_message text;
  v_expires timestamptz;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-shared-memory-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_other]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK shared memory', 'qa-sm-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'),
    (v_tenant, v_other, 'owner');
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id)
  VALUES (v_tenant, v_owner, 'לילו', 'לילו', 'session_abc123', v_project);

  -- A short item is saved for the route's owner and expires in 36 hours.
  v_result := public.claude_project_remember(v_project, 'short', 'today.calendar', ' פגישה ב-10 ');
  IF (v_result ->> 'saved')::int <> 1 THEN
    RAISE EXCEPTION 'one item must be saved, got %', v_result;
  END IF;
  SELECT expires_at INTO v_expires FROM public.carmen_shared_memory
  WHERE tenant_id = v_tenant AND user_id = v_owner AND key = 'today.calendar'
    AND content = 'פגישה ב-10' AND source_label = 'לילו';
  IF v_expires IS NULL OR v_expires < now() + interval '35 hours' THEN
    RAISE EXCEPTION 'a short item must be trimmed and expire in 36 hours, got %', v_expires;
  END IF;

  -- The same key replaces it; a long item never expires.
  PERFORM public.claude_project_remember(v_project, 'long', 'today.calendar', 'אחר');
  SELECT count(*) INTO v_rows FROM public.carmen_shared_memory
  WHERE tenant_id = v_tenant AND user_id = v_owner AND expires_at IS NULL AND content = 'אחר';
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the same key must replace the item as long, got % rows', v_rows;
  END IF;

  -- Bad input is refused by name.
  BEGIN
    PERFORM public.claude_project_remember(v_project, 'forever', 'a', 'b');
    RAISE EXCEPTION 'an unknown scope must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%scope must be%' THEN
      RAISE EXCEPTION 'an unknown scope must be refused by name, got %', v_message;
    END IF;
  END;
  BEGIN
    PERFORM public.claude_project_remember(v_project, 'short', 'Bad Key', 'b');
    RAISE EXCEPTION 'a bad key must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%key % must be%' THEN
      RAISE EXCEPTION 'a bad key must be refused by name, got %', v_message;
    END IF;
  END;
  BEGIN
    PERFORM public.claude_project_remember('chan_unknown' || v_tag, 'short', 'a', 'b');
    RAISE EXCEPTION 'a project without a route must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%no active route%' THEN
      RAISE EXCEPTION 'a project without a route must be refused by name, got %', v_message;
    END IF;
  END;

  -- The list shows the live item.
  v_result := public.claude_project_memory(v_project);
  IF jsonb_array_length(v_result) <> 1 OR v_result -> 0 ->> 'key' <> 'today.calendar' THEN
    RAISE EXCEPTION 'the list must show the one live item, got %', v_result;
  END IF;

  -- Another member of the org reads nothing; the owner reads their item.
  PERFORM pg_temp.qa_sign_in(v_other);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.carmen_shared_memory;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'another user must not read the owner''s memory, got % rows', v_rows;
  END IF;
  BEGIN
    PERFORM public.claude_project_remember(v_project, 'short', 'x', 'y');
    RAISE EXCEPTION 'a signed-in user must not call claude_project_remember';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM pg_temp.qa_sign_in(v_owner);
  SELECT count(*) INTO v_rows FROM public.carmen_shared_memory;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the owner must read their item, got % rows', v_rows;
  END IF;
  RESET ROLE;

  -- Forget deletes it.
  v_result := public.claude_project_forget(v_project, 'today.calendar');
  IF (v_result ->> 'deleted')::int <> 1 THEN
    RAISE EXCEPTION 'forget must delete the item, got %', v_result;
  END IF;

  RAISE NOTICE 'carmen_shared_memory: all checks passed';
END
$test$;

ROLLBACK;
