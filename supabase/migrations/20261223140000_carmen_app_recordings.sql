-- Carmen Android app: upload a recording and read its transcript.
--
-- The app keeps its own organization, independent of the website's active one
-- (user_active_tenant). RLS on public.zoom_recordings follows user_active_tenant, so
-- when the two differ the app can neither add a recording to its organization nor
-- read it back.
--
-- Each operation gets a SECURITY DEFINER function that checks membership in
-- p_tenant_id and reaches only the caller's own app uploads: rows whose file sits in
-- `<tenant>/app/<user>/` of the private `recordings` bucket. The existing RLS policies
-- on zoom_recordings and storage.objects stay untouched, and no existing row changes.

-- The folder that holds a user's app uploads in an organization.
CREATE OR REPLACE FUNCTION public.carmen_app_recordings_folder(
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT p_tenant_id::text || '/app/' || p_user_id::text || '/';
$$;

REVOKE ALL ON FUNCTION public.carmen_app_recordings_folder(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

-- Adds the recording of a file the caller already uploaded to their own app folder,
-- after checking membership in p_tenant_id, and returns its id. A repeated call for the
-- same file returns the same recording.
CREATE OR REPLACE FUNCTION public.carmen_app_create_recording(
  p_tenant_id uuid,
  p_file_path text,
  p_topic text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_topic text := NULLIF(left(btrim(COALESCE(p_topic, '')), 200), '');
  v_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_create_recording: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_file_path IS NULL
    OR NOT starts_with(p_file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user))
  THEN
    RAISE EXCEPTION 'carmen_app_create_recording: the file is not in the caller''s folder'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'recordings' AND o.name = p_file_path
  ) THEN
    RAISE EXCEPTION 'carmen_app_create_recording: the file was not uploaded'
      USING ERRCODE = 'no_data_found';
  END IF;

  -- One recording per file, also when two calls for it run at once.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_file_path, 0));

  SELECT r.id INTO v_id
  FROM public.zoom_recordings r
  WHERE r.tenant_id = p_tenant_id AND r.file_path = p_file_path;

  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  INSERT INTO public.zoom_recordings (
    tenant_id, meeting_id, meeting_topic, topic_set_manually,
    start_time, source, recording_type, file_path
  )
  VALUES (
    p_tenant_id,
    'manual_' || gen_random_uuid(),
    -- The default is MANUAL_RECORDING_TOPIC (_shared/manual-recording-topic.ts).
    COALESCE(v_topic, 'הקלטה ידנית'),
    v_topic IS NOT NULL,
    now(),
    'manual',
    'manual',
    p_file_path
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_create_recording(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_create_recording(uuid, text, text)
  TO authenticated;

-- Lists the caller's own app uploads in p_tenant_id, newest first, after checking
-- membership. The transcript itself is read one at a time, since it can be long.
CREATE OR REPLACE FUNCTION public.carmen_app_list_recordings(
  p_tenant_id uuid,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  topic text,
  created_at timestamptz,
  updated_at timestamptz,
  transcription_status text,
  has_transcript boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_list_recordings: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.meeting_topic,
    r.created_at,
    r.updated_at,
    r.transcription_status,
    COALESCE(btrim(r.transcription), '') <> ''
  FROM public.zoom_recordings r
  WHERE r.tenant_id = p_tenant_id
    AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user))
  ORDER BY r.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_list_recordings(uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_list_recordings(uuid, integer)
  TO authenticated;

-- The transcript of one of the caller's own app uploads in p_tenant_id, after checking
-- membership; null while it has none.
CREATE OR REPLACE FUNCTION public.carmen_app_recording_transcript(
  p_tenant_id uuid,
  p_recording_id uuid
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_transcript text;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_recording_transcript: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT r.transcription INTO v_transcript
  FROM public.zoom_recordings r
  WHERE r.id = p_recording_id
    AND r.tenant_id = p_tenant_id
    AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'carmen_app_recording_transcript: recording % not found', p_recording_id
      USING ERRCODE = 'no_data_found';
  END IF;

  RETURN v_transcript;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_recording_transcript(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_recording_transcript(uuid, uuid)
  TO authenticated;
