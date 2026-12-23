-- Transcription engines (20261223050000_transcription_engines): only owners pick
-- the org's engine, and a recording's transcripts are visible exactly to who sees
-- the recording. Synthetic users and tenants in one transaction, rolled back.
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
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_recording uuid;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-transcription-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member, v_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-te-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-te-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_own, v_member, 'member'),
    (v_other, v_outsider, 'owner');
  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, transcription)
  VALUES (v_own, 'qa-te-' || v_tag, 'synthetic') RETURNING id INTO v_recording;
  INSERT INTO public.recording_transcripts (tenant_id, recording_id, engine, transcript)
  VALUES (v_own, v_recording, 'original', 'synthetic');

  -- The owner saves the engine and changes it, as the screen's upsert does.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.tenant_transcription_settings (tenant_id, engine)
  VALUES (v_own, 'openai');
  INSERT INTO public.tenant_transcription_settings (tenant_id, engine)
  VALUES (v_own, 'elevenlabs')
  ON CONFLICT (tenant_id) DO UPDATE SET engine = excluded.engine;
  SELECT count(*) INTO v_rows FROM public.recording_transcripts;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'owner: must read the recording''s transcript, saw %', v_rows;
  END IF;
  BEGIN
    UPDATE public.recording_transcripts SET transcript = 'x';
    RAISE EXCEPTION 'owner: writing a transcript must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- A member reads the engine but cannot change it.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_transcription_settings;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: must read the org''s engine, saw %', v_rows;
  END IF;
  UPDATE public.tenant_transcription_settings SET engine = 'recall';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: changing the engine must be refused';
  END IF;
  RESET ROLE;

  -- Another org's owner sees neither the engine nor the transcripts.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  SELECT (SELECT count(*) FROM public.tenant_transcription_settings)
    + (SELECT count(*) FROM public.recording_transcripts) INTO v_rows;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'other org: must see nothing, saw %', v_rows;
  END IF;
  BEGIN
    INSERT INTO public.tenant_transcription_settings (tenant_id, engine)
    VALUES (v_own, 'openai');
    RAISE EXCEPTION 'other org: saving this org''s engine must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- anon gets nothing.
  PERFORM set_config('request.jwt.claims', '', true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.recording_transcripts;
    RAISE EXCEPTION 'anon: reading transcripts must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END
$test$;
SELECT 'Transcription engines: owner saves, transcripts follow the recording, other org and anon refused' AS result;
ROLLBACK;
