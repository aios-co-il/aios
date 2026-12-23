-- Carmen Android app recordings (20261223140000): a member adds and reads their own
-- uploads in the app's org while the website has another org open; a peer, another
-- folder, a missing file, a non-member and anon are refused. Rolls back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- Runs p_sql as the current role and fails unless it raises p_state.
CREATE FUNCTION pg_temp.qa_refused(p_what text, p_sql text, p_state text)
RETURNS void
LANGUAGE plpgsql
AS $fn$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> p_state THEN
      RAISE EXCEPTION '%: expected %, got % (%)', p_what, p_state, SQLSTATE, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION '%: was not refused', p_what;
END;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_peer uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_site uuid;
  v_app uuid;
  v_path text;
  v_id uuid;
  v_unnamed uuid;
  v_rows integer;
  v_row public.zoom_recordings;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-app-rec-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_peer, v_outsider]) AS u;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site org', 'qa-ar-site-' || v_tag) RETURNING id INTO v_site;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK app org', 'qa-ar-app-' || v_tag) RETURNING id INTO v_app;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_site, v_member, 'member'),
    (v_app, v_member, 'member'),
    (v_app, v_peer, 'member'),
    (v_site, v_outsider, 'member');
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_member, v_site),
    (v_peer, v_app),
    (v_outsider, v_site);

  v_path := v_app || '/app/' || v_member || '/1-0.m4a';

  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;

  -- The app uploads as the user: the bucket's own policy accepts the member's org folder.
  INSERT INTO storage.objects (bucket_id, name) VALUES
    ('recordings', v_path),
    ('recordings', v_app || '/app/' || v_member || '/2-0.m4a');

  -- Precondition (the old path): RLS refuses a direct insert outside the site's org.
  PERFORM pg_temp.qa_refused('direct insert', format(
    'INSERT INTO public.zoom_recordings (tenant_id, meeting_id) VALUES (%L, %L)', v_app, 'x'), '42501');

  v_id := public.carmen_app_create_recording(v_app, v_path, '  פגישת צוות  ');
  IF public.carmen_app_create_recording(v_app, v_path, NULL) <> v_id THEN
    RAISE EXCEPTION 'a repeated call must return the same recording';
  END IF;
  v_unnamed := public.carmen_app_create_recording(v_app, v_app || '/app/' || v_member || '/2-0.m4a', ' ');

  SELECT count(*) INTO v_rows FROM public.carmen_app_list_recordings(v_app)
  WHERE id IN (v_id, v_unnamed) AND NOT has_transcript;
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'member: must list both own uploads, got %', v_rows;
  END IF;
  IF public.carmen_app_recording_transcript(v_app, v_id) IS NOT NULL THEN
    RAISE EXCEPTION 'a new recording has no transcript';
  END IF;

  PERFORM pg_temp.qa_refused('missing file', format(
    'SELECT public.carmen_app_create_recording(%L, %L)', v_app, v_app || '/app/' || v_member || '/none.m4a'), 'P0002');
  PERFORM pg_temp.qa_refused('file outside the app folder', format(
    'SELECT public.carmen_app_create_recording(%L, %L)', v_app, v_app || '/1.m4a'), '42501');
  PERFORM pg_temp.qa_refused('another org''s file', format(
    'SELECT public.carmen_app_create_recording(%L, %L)', v_site, v_path), '42501');

  RESET ROLE;
  SELECT * INTO v_row FROM public.zoom_recordings WHERE id = v_id;
  IF v_row.tenant_id <> v_app OR v_row.meeting_topic <> 'פגישת צוות'
    OR NOT v_row.topic_set_manually OR v_row.source <> 'manual' THEN
    RAISE EXCEPTION 'the named recording was stored wrong: %', v_row;
  END IF;
  SELECT * INTO v_row FROM public.zoom_recordings WHERE id = v_unnamed;
  IF v_row.meeting_topic <> 'הקלטה ידנית' OR v_row.topic_set_manually THEN
    RAISE EXCEPTION 'the unnamed recording was stored wrong: %', v_row;
  END IF;
  UPDATE public.zoom_recordings SET transcription = 'שלום' WHERE id = v_id;

  SET LOCAL ROLE authenticated;
  IF public.carmen_app_recording_transcript(v_app, v_id) <> 'שלום' THEN
    RAISE EXCEPTION 'member: must read the transcript';
  END IF;
  PERFORM pg_temp.qa_refused('recording under another org', format(
    'SELECT public.carmen_app_recording_transcript(%L, %L)', v_site, v_id), 'P0002');

  -- A peer in the same org sees none of it.
  PERFORM pg_temp.qa_sign_in(v_peer);
  SELECT count(*) INTO v_rows FROM public.carmen_app_list_recordings(v_app);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'peer: must not list another member''s uploads, got %', v_rows;
  END IF;
  PERFORM pg_temp.qa_refused('peer transcript', format(
    'SELECT public.carmen_app_recording_transcript(%L, %L)', v_app, v_id), 'P0002');
  PERFORM pg_temp.qa_refused('peer create', format(
    'SELECT public.carmen_app_create_recording(%L, %L)', v_app, v_path), '42501');

  PERFORM pg_temp.qa_sign_in(v_outsider);
  PERFORM pg_temp.qa_refused('outsider list', format(
    'SELECT * FROM public.carmen_app_list_recordings(%L)', v_app), '42501');
  PERFORM pg_temp.qa_refused('outsider transcript', format(
    'SELECT public.carmen_app_recording_transcript(%L, %L)', v_app, v_id), '42501');
  PERFORM pg_temp.qa_refused('outsider create', format(
    'SELECT public.carmen_app_create_recording(%L, %L)', v_app, v_app || '/app/' || v_outsider || '/1.m4a'), '42501');

  RESET ROLE;
  SET LOCAL ROLE anon;
  PERFORM pg_temp.qa_refused('anon list', format(
    'SELECT * FROM public.carmen_app_list_recordings(%L)', v_app), '42501');
  RESET ROLE;
END;
$test$;

ROLLBACK;
