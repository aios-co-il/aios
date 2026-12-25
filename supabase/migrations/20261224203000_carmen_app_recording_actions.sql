-- Carmen Android app: rename, assign and delete an uploaded recording.
--
-- Same rules as 20261223140000_carmen_app_recordings.sql: every function checks
-- membership in p_tenant_id, the organization the app works in, and reaches only the
-- caller's own app uploads. RLS policies and existing rows stay untouched.
--
-- A recording is assigned to a client or a lead of p_tenant_id that the caller may see on
-- the website. The clients' and leads' SELECT policies follow the website's active
-- organization, so carmen_app_visible_targets repeats their role rules for p_tenant_id.

-- The clients and leads of p_tenant_id that the signed-in user may see there, by the role
-- rules of the SELECT policies on clients and leads. Rows of other organizations (shared
-- agencies) and archived leads are left out. p_kind and p_ids narrow it; null means all.
CREATE OR REPLACE FUNCTION public.carmen_app_visible_targets(
  p_tenant_id uuid,
  p_kind text DEFAULT NULL,
  p_ids uuid[] DEFAULT NULL
)
RETURNS TABLE (
  kind text,
  id uuid,
  name text,
  detail text,
  agency_id uuid,
  is_active boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_campaigner_id uuid;
  v_sales_person_id uuid;
  v_all boolean;
  v_team_manager boolean;
  v_campaigner boolean;
  v_sales_person boolean;
  v_seo boolean;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RETURN;
  END IF;

  SELECT p.campaigner_id, p.sales_person_id
  INTO v_campaigner_id, v_sales_person_id
  FROM public.profiles p
  WHERE p.id = v_user;

  v_all := public.user_has_app_role_in_tenant(v_user, 'owner', p_tenant_id)
    OR (
      public.is_super_admin(v_user)
      AND EXISTS (
        SELECT 1 FROM public.tenants t
        WHERE t.id = p_tenant_id AND t.allow_super_admin_access
      )
    );
  v_team_manager := public.user_has_app_role_in_tenant(v_user, 'team_manager', p_tenant_id);
  v_campaigner := public.user_has_app_role_in_tenant(v_user, 'campaigner', p_tenant_id);
  v_sales_person := public.user_has_app_role_in_tenant(v_user, 'sales_person', p_tenant_id);
  -- user_has_seo_scope, with the role read in p_tenant_id.
  v_seo := public.user_has_app_role_in_tenant(v_user, 'seo', p_tenant_id)
    OR EXISTS (
      SELECT 1 FROM public.campaigners cm
      WHERE cm.id = v_campaigner_id AND cm.role @> ARRAY['SEO']::text[]
    );

  IF p_kind IS NULL OR p_kind = 'client' THEN
    RETURN QUERY
    SELECT
      'client'::text, c.id, c.name, NULL::text, c.agency_id,
      c.status = 'active'::public.client_status, c.created_at
    FROM public.clients c
    WHERE c.tenant_id = p_tenant_id
      AND (p_ids IS NULL OR c.id = ANY (p_ids))
      AND (
        v_all
        OR (v_team_manager AND public.user_manages_agency(v_user, c.agency_id))
        OR (
          v_campaigner
          AND EXISTS (
            SELECT 1 FROM public.client_team ct
            WHERE ct.client_id = c.id AND ct.campaigner_id = v_campaigner_id
          )
        )
        OR EXISTS (
          SELECT 1 FROM public.sales_person_agencies spa
          WHERE spa.sales_person_id = v_sales_person_id AND spa.agency_id = c.agency_id
        )
        OR (v_seo AND (c.is_seo_client OR c.services @> '["seo"]'::jsonb))
      );
  END IF;

  IF p_kind IS NULL OR p_kind = 'lead' THEN
    RETURN QUERY
    SELECT
      'lead'::text, l.id,
      COALESCE(NULLIF(btrim(l.contact_name), ''), l.company_name),
      CASE
        WHEN NULLIF(btrim(l.contact_name), '') IS DISTINCT FROM l.company_name
          AND NULLIF(btrim(l.contact_name), '') IS NOT NULL
          THEN l.company_name
        ELSE l.phone
      END,
      l.agency_id, true, l.created_at
    FROM public.leads l
    WHERE l.tenant_id = p_tenant_id
      AND l.archived_at IS NULL
      AND (p_ids IS NULL OR l.id = ANY (p_ids))
      AND (
        v_all
        OR (v_team_manager AND public.user_manages_agency(v_user, l.agency_id))
        OR (
          v_sales_person
          AND (
            l.sales_person_id = v_sales_person_id
            OR EXISTS (
              SELECT 1 FROM public.lead_sales_people lsp
              WHERE lsp.lead_id = l.id
                AND lsp.tenant_id = p_tenant_id
                AND lsp.sales_person_id = v_sales_person_id
            )
          )
        )
      );
  END IF;
END;
$$;

-- Internal helper of the functions below, never called directly by users.
REVOKE ALL ON FUNCTION public.carmen_app_visible_targets(uuid, text, uuid[])
  FROM PUBLIC, anon, authenticated;

-- The clients (p_kind 'client', active first) or leads ('lead', newest first) of
-- p_tenant_id the caller may assign a recording to, after checking membership.
CREATE OR REPLACE FUNCTION public.carmen_app_recording_targets(
  p_tenant_id uuid,
  p_kind text,
  p_search text DEFAULT NULL
)
RETURNS TABLE (id uuid, name text, detail text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_search text := lower(btrim(COALESCE(p_search, '')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_recording_targets: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_kind IS NULL OR p_kind NOT IN ('client', 'lead') THEN
    RAISE EXCEPTION 'carmen_app_recording_targets: invalid kind %', p_kind
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  RETURN QUERY
  SELECT t.id, t.name, t.detail
  FROM public.carmen_app_visible_targets(p_tenant_id, p_kind) t
  WHERE v_search = ''
    OR strpos(lower(t.name), v_search) > 0
    OR strpos(lower(COALESCE(t.detail, '')), v_search) > 0
  ORDER BY
    t.is_active DESC,
    CASE WHEN p_kind = 'lead' THEN t.created_at END DESC,
    t.name
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_recording_targets(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_recording_targets(uuid, text, text)
  TO authenticated;

-- The list also says what each recording is assigned to and which files it holds. The
-- name of a client or lead the caller may not see is null.
DROP FUNCTION public.carmen_app_list_recordings(uuid, integer);
CREATE FUNCTION public.carmen_app_list_recordings(
  p_tenant_id uuid,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  topic text,
  created_at timestamptz,
  updated_at timestamptz,
  transcription_status text,
  has_transcript boolean,
  assigned_kind text,
  assigned_name text,
  file_paths text[]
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
  WITH own AS (
    SELECT r.*
    FROM public.zoom_recordings r
    WHERE r.tenant_id = p_tenant_id
      AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user))
    ORDER BY r.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
  ),
  targets AS (
    SELECT t.kind, t.id, t.name
    FROM public.carmen_app_visible_targets(
      p_tenant_id,
      NULL,
      ARRAY(SELECT COALESCE(o.client_id, o.lead_id) FROM own o)
    ) t
  )
  SELECT
    o.id,
    o.meeting_topic,
    o.created_at,
    o.updated_at,
    o.transcription_status,
    COALESCE(btrim(o.transcription), '') <> '',
    CASE
      WHEN o.client_id IS NOT NULL THEN 'client'
      WHEN o.lead_id IS NOT NULL THEN 'lead'
    END,
    t.name,
    array_remove(
      ARRAY[o.file_path, o.audio_file_path, o.thumbnail_path] || o.audio_file_paths,
      NULL
    )
  FROM own o
  LEFT JOIN targets t ON t.id = COALESCE(o.client_id, o.lead_id)
  ORDER BY o.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_list_recordings(uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_list_recordings(uuid, integer)
  TO authenticated;

-- Renames one of the caller's own app uploads in p_tenant_id, after checking membership.
-- A typed name is kept: the summary never renames it (topic_set_manually).
CREATE OR REPLACE FUNCTION public.carmen_app_rename_recording(
  p_tenant_id uuid,
  p_recording_id uuid,
  p_topic text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_topic text := NULLIF(left(btrim(COALESCE(p_topic, '')), 200), '');
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_rename_recording: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_topic IS NULL THEN
    RAISE EXCEPTION 'carmen_app_rename_recording: the name is empty'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE public.zoom_recordings r
  SET meeting_topic = v_topic, topic_set_manually = true
  WHERE r.id = p_recording_id
    AND r.tenant_id = p_tenant_id
    AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'carmen_app_rename_recording: recording % not found', p_recording_id
      USING ERRCODE = 'no_data_found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_rename_recording(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_rename_recording(uuid, uuid, text)
  TO authenticated;

-- Assigns one of the caller's own app uploads in p_tenant_id to a client or a lead the
-- caller may see there, replacing any earlier assignment; null p_kind and p_target_id
-- leave it unassigned.
CREATE OR REPLACE FUNCTION public.carmen_app_assign_recording(
  p_tenant_id uuid,
  p_recording_id uuid,
  p_kind text DEFAULT NULL,
  p_target_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_agency_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_assign_recording: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF (p_kind IS NULL) <> (p_target_id IS NULL) OR p_kind NOT IN ('client', 'lead') THEN
    RAISE EXCEPTION 'carmen_app_assign_recording: invalid target % %', p_kind, p_target_id
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_target_id IS NOT NULL THEN
    SELECT t.agency_id INTO v_agency_id
    FROM public.carmen_app_visible_targets(p_tenant_id, p_kind, ARRAY[p_target_id]) t;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'carmen_app_assign_recording: % % not found', p_kind, p_target_id
        USING ERRCODE = 'no_data_found';
    END IF;
  END IF;

  -- The columns the website's assignment sets, with the scope of assignmentFor
  -- (summarize-recording/recording-updates.ts).
  UPDATE public.zoom_recordings r
  SET client_id = CASE WHEN p_kind = 'client' THEN p_target_id END,
      lead_id = CASE WHEN p_kind = 'lead' THEN p_target_id END,
      agency_id = CASE WHEN p_kind = 'client' THEN v_agency_id END,
      campaigner_ids = '{}',
      suggested_client_id = NULL,
      summary_scope = p_kind
  WHERE r.id = p_recording_id
    AND r.tenant_id = p_tenant_id
    AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'carmen_app_assign_recording: recording % not found', p_recording_id
      USING ERRCODE = 'no_data_found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_assign_recording(uuid, uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_assign_recording(uuid, uuid, text, uuid)
  TO authenticated;

-- Deletes one of the caller's own app uploads in p_tenant_id, after checking membership.
-- The app removes its files first, through the bucket's own policy.
CREATE OR REPLACE FUNCTION public.carmen_app_delete_recording(
  p_tenant_id uuid,
  p_recording_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_app_delete_recording: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  DELETE FROM public.zoom_recordings r
  WHERE r.id = p_recording_id
    AND r.tenant_id = p_tenant_id
    AND starts_with(r.file_path, public.carmen_app_recordings_folder(p_tenant_id, v_user));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'carmen_app_delete_recording: recording % not found', p_recording_id
      USING ERRCODE = 'no_data_found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_app_delete_recording(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_app_delete_recording(uuid, uuid)
  TO authenticated;
