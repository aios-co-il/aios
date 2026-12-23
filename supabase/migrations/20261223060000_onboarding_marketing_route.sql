-- Onboarding bot, 23.12 (David): finished conversations go to the marketing onboarding thread,
-- answers can be recorded, and the x10 question asks about 10x revenue.
--
-- 1. carmen_project_routes purpose 'onboarding' + claude_onboarding_attach.
-- 2. onboarding_links.transcriptions + onboarding_claim_transcription: a cap on voice answers
--    per link, because the chat is public and each transcription is paid.
-- 3. The seeded x10_vision question text, in every org's default set that still has the old text.
--
-- Part 1: onboarding conversations go to the org's marketing onboarding thread.
-- A Carmen project route with purpose 'onboarding' points at that thread's session. When an
-- onboarding conversation ends (a lead from the site chat or a client from the card link),
-- onboarding-chat sends the answers and the transcript there, framed as an outside person's
-- words. The route never receives chat or WhatsApp, and the thread is not asked to answer.
--
-- No existing route changes: the purpose check only gains a value, and the attach function is new.
-- Grants: both new functions run for service_role only, like claude_meeting_summary_attach.
-- No trigger fires: onboarding_question_sets and onboarding_links have none.

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_purpose_chk;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_purpose_chk
  CHECK (purpose IN ('chat', 'meeting_summary', 'onboarding'));

COMMENT ON COLUMN public.carmen_project_routes.purpose IS
  'chat: Carmen hands users'' messages to the project. meeting_summary: the project writes the org''s meeting summaries and never receives chat (aios#1769). onboarding: the project receives the org''s finished onboarding conversations and never receives chat.';

-- One onboarding route per org.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_project_routes_one_onboarding_route
  ON public.carmen_project_routes (tenant_id)
  WHERE purpose = 'onboarding';

-- Creates the org's onboarding route, or points it at the calling thread's session. The
-- marketing onboarding thread calls this from the Supabase connector once, and again if it is
-- replaced. The route belongs to the org's owner.
CREATE OR REPLACE FUNCTION public.claude_onboarding_attach(
  p_tenant_id uuid,
  p_session_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
declare
  v_owner uuid;
  v_route uuid;
  v_previous text;
begin
  if coalesce(p_session_id, '') !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'claude_onboarding_attach: % is not a cloud session id', p_session_id;
  end if;

  select id, cloud_session_id into v_route, v_previous
  from public.carmen_project_routes
  where tenant_id = p_tenant_id and purpose = 'onboarding'
  for update;

  if v_route is null then
    select user_id into v_owner
    from public.user_roles
    where tenant_id = p_tenant_id and role = 'owner'
    order by created_at
    limit 1;
    if v_owner is null then
      raise exception 'claude_onboarding_attach: org % has no owner', p_tenant_id;
    end if;
    insert into public.carmen_project_routes (
      tenant_id, owner_user_id, trigger_word, label, description,
      cloud_session_id, emoji, purpose
    ) values (
      p_tenant_id, v_owner, 'אונבורדינג', 'אונבורדינג שיווק',
      'Receives the org''s finished onboarding conversations. Receives no chat.',
      p_session_id, '🧭', 'onboarding'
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

REVOKE ALL ON FUNCTION public.claude_onboarding_attach(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_onboarding_attach(uuid, text) TO service_role;

-- Part 2: voice answers. Each transcription is claimed under the link's row lock, so a public
-- caller cannot spend past the cap.
ALTER TABLE public.onboarding_links
  ADD COLUMN IF NOT EXISTS transcriptions integer NOT NULL DEFAULT 0 CHECK (transcriptions >= 0);

COMMENT ON COLUMN public.onboarding_links.transcriptions IS
  'Voice answers transcribed for this link; onboarding_claim_transcription caps them.';

-- Counts one transcription for an open, unexpired link under the cap; says why not otherwise.
CREATE OR REPLACE FUNCTION public.onboarding_claim_transcription(
  p_token_hash text,
  p_max integer
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.onboarding_links%ROWTYPE;
BEGIN
  SELECT * INTO v_link FROM public.onboarding_links WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  IF v_link.status = 'done' THEN
    RETURN jsonb_build_object('status', 'done');
  END IF;
  IF v_link.expires_at < now() THEN
    RETURN jsonb_build_object('status', 'expired');
  END IF;
  IF v_link.transcriptions >= p_max THEN
    RETURN jsonb_build_object('status', 'limit');
  END IF;
  UPDATE public.onboarding_links
  SET transcriptions = transcriptions + 1
  WHERE id = v_link.id AND tenant_id = v_link.tenant_id;
  RETURN jsonb_build_object('status', 'ok', 'tenant_id', v_link.tenant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.onboarding_claim_transcription(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_claim_transcription(text, integer) TO service_role;

-- Part 3: the x10 question asks about 10x revenue and what it takes (David, 23.12). Only the
-- default sets whose x10_vision still has the seeded text change; an edited set is left alone.
UPDATE public.onboarding_question_sets AS s
SET config = jsonb_set(
      s.config,
      ARRAY['questions', (q.idx - 1)::text, 'text'],
      to_jsonb('איך העסק שלך ייראה כשההכנסות שלו יהיו פי 10 מהיום? מה יהיה שונה בו, מה זה ידרוש ממך, ומה צריך להפסיק לעשות כדי להגיע לשם?'::text)
    ),
    updated_at = now()
FROM (
  SELECT qs.id, qs.tenant_id, e.idx
  FROM public.onboarding_question_sets qs,
       jsonb_array_elements(qs.config -> 'questions') WITH ORDINALITY AS e(item, idx)
  WHERE qs.key = 'default'
    AND e.item ->> 'key' = 'x10_vision'
    AND e.item ->> 'text' = 'איך העסק נראה פי 10 בעוד 3 שנים, ומה צריך להפסיק לעשות כדי להגיע לשם?'
) AS q
WHERE s.id = q.id AND s.tenant_id = q.tenant_id;
