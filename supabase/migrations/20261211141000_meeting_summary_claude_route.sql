-- aios#1769: meeting summaries are written by Claude in a dedicated project thread, not
-- through a paid model API. A Carmen project route with purpose 'meeting_summary' points at
-- that thread's session; each summary is a carmen_project_requests row of kind
-- 'meeting_summary' that carries the summary job. The thread reads the transcript with
-- claude_meeting_transcript(request id) and answers with claude_project_reply, which saves
-- the summary on the recording. A request with no answer after 30 minutes is summarized by
-- the platform model instead (meeting-summary-sweep, every 10 minutes).
--
-- Triggers fired: trg_carmen_project_routes_updated_at when claude_meeting_summary_attach
-- updates a route. No existing row changes: existing routes get purpose 'chat' and existing
-- requests kind 'chat'. Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'chat';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_project_routes_purpose_chk'
  ) THEN
    ALTER TABLE public.carmen_project_routes
      ADD CONSTRAINT carmen_project_routes_purpose_chk
      CHECK (purpose IN ('chat', 'meeting_summary'));
  END IF;
END;
$$;

COMMENT ON COLUMN public.carmen_project_routes.purpose IS
  'chat: Carmen hands users'' messages to the project. meeting_summary: the project writes the org''s meeting summaries and never receives chat (aios#1769).';

-- One summary route per org.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_project_routes_one_summary_route
  ON public.carmen_project_routes (tenant_id)
  WHERE purpose = 'meeting_summary';

ALTER TABLE public.carmen_project_requests
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'chat',
  ADD COLUMN IF NOT EXISTS summary_job jsonb,
  ADD COLUMN IF NOT EXISTS fallback_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_project_requests_kind_chk'
  ) THEN
    ALTER TABLE public.carmen_project_requests
      ADD CONSTRAINT carmen_project_requests_kind_chk
      CHECK (
        kind IN ('chat', 'meeting_summary')
        AND (kind = 'meeting_summary') = (summary_job IS NOT NULL)
      );
  END IF;
END;
$$;

COMMENT ON COLUMN public.carmen_project_requests.summary_job IS
  'The meeting summary job (recording, target, creator) a meeting_summary request saves its answer to (aios#1769).';
COMMENT ON COLUMN public.carmen_project_requests.fallback_at IS
  'When the platform model wrote this summary because the project had not answered in time.';

-- The sweep reads unanswered summary requests by age.
CREATE INDEX IF NOT EXISTS carmen_project_requests_open_summaries
  ON public.carmen_project_requests (created_at)
  WHERE kind = 'meeting_summary' AND last_reply_at IS NULL AND fallback_at IS NULL;

-- The transcript and details a summary request asks about. Readable for 3 days.
CREATE OR REPLACE FUNCTION public.claude_meeting_transcript(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_job jsonb;
  v_tenant uuid;
  v_result jsonb;
begin
  select summary_job, tenant_id into v_job, v_tenant
  from public.carmen_project_requests
  where id = p_request_id
    and kind = 'meeting_summary'
    and created_at > now() - interval '3 days';
  if v_job is null then
    raise exception 'claude_meeting_transcript: no open summary request %', p_request_id;
  end if;

  select jsonb_build_object(
    'request_id', p_request_id,
    'target_name', v_job->>'target_name',
    'meeting_topic', r.meeting_topic,
    'start_time', r.start_time,
    'duration_minutes', r.duration,
    'transcript', r.transcription
  ) into v_result
  from public.zoom_recordings r
  where r.id = (v_job->>'recording_id')::uuid
    and r.tenant_id = v_tenant;
  if v_result is null or v_result->>'transcript' is null then
    raise exception 'claude_meeting_transcript: recording of request % has no transcript', p_request_id;
  end if;
  return v_result;
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_meeting_transcript(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_meeting_transcript(uuid) TO service_role;

-- Creates the org's summary route, or points it at the calling thread's session. The thread
-- that writes summaries calls this from the Supabase connector once, and again if it is
-- replaced. The route belongs to the org's owner and never receives chat or WhatsApp.
CREATE OR REPLACE FUNCTION public.claude_meeting_summary_attach(
  p_tenant_id uuid,
  p_session_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_owner uuid;
  v_route uuid;
  v_previous text;
begin
  if coalesce(p_session_id, '') !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'claude_meeting_summary_attach: % is not a cloud session id', p_session_id;
  end if;

  select id, cloud_session_id into v_route, v_previous
  from public.carmen_project_routes
  where tenant_id = p_tenant_id and purpose = 'meeting_summary'
  for update;

  if v_route is null then
    select user_id into v_owner
    from public.user_roles
    where tenant_id = p_tenant_id and role = 'owner'
    order by created_at
    limit 1;
    if v_owner is null then
      raise exception 'claude_meeting_summary_attach: org % has no owner', p_tenant_id;
    end if;
    insert into public.carmen_project_routes (
      tenant_id, owner_user_id, trigger_word, label, description,
      cloud_session_id, emoji, purpose
    ) values (
      p_tenant_id, v_owner, 'סיכומים', 'מסכם ומתמלל',
      'Writes the org''s meeting summaries (aios#1769). Receives no chat.',
      p_session_id, '📝', 'meeting_summary'
    )
    returning id into v_route;
  else
    update public.carmen_project_routes
    set cloud_session_id = p_session_id, active = true
    where id = v_route;
  end if;

  return jsonb_build_object(
    'route_id', v_route,
    'previous_session_id', v_previous,
    'session_id', p_session_id
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_meeting_summary_attach(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_meeting_summary_attach(uuid, text) TO service_role;

-- Every 10 minutes: summarize with the platform model what the project left unanswered.
-- Skips with a NOTICE when pg_cron, Vault or the project_url / service_role_key secrets are
-- missing.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'meeting-summary-sweep cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'meeting-summary-sweep') THEN
    RAISE NOTICE 'meeting-summary-sweep cron: job already exists, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'meeting-summary-sweep cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'meeting-summary-sweep',
    '*/10 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/meeting-summary-sweep',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 300000
      );
    $cron$
  );
END;
$$;
