-- Lilo's chat on the marketing site (aios.co.il). Each visitor conversation and its messages are
-- kept in the site's org (site_sites.tenant_id). Only the public site-chat edge function writes
-- them, through the service role: visitors and members have no table or function access.

CREATE TABLE public.site_chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- SHA-256 of the visitor's IP: enough to rate-limit without keeping the address.
  ip_hash text NOT NULL CHECK (char_length(ip_hash) BETWEEN 1 AND 128),
  page text CHECK (char_length(page) <= 200),
  -- Set once by site_chat_claim_lead before the lead is sent: one lead per conversation.
  lead_claimed_at timestamptz,
  -- The lead's phone (local Israeli form), to send one lead per phone.
  lead_phone text CHECK (char_length(lead_phone) <= 20),
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX site_chat_sessions_ip_idx
  ON public.site_chat_sessions (tenant_id, ip_hash, created_at DESC);

CREATE INDEX site_chat_sessions_created_idx
  ON public.site_chat_sessions (tenant_id, created_at);

CREATE INDEX site_chat_sessions_lead_phone_idx
  ON public.site_chat_sessions (tenant_id, lead_phone)
  WHERE lead_phone IS NOT NULL;

CREATE TABLE public.site_chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.site_chat_sessions(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('visitor', 'lilo')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX site_chat_messages_session_idx
  ON public.site_chat_messages (session_id, id);

CREATE INDEX site_chat_messages_visitor_day_idx
  ON public.site_chat_messages (tenant_id, created_at)
  WHERE role = 'visitor';

-- RLS on with no policies: only the service role (which bypasses RLS) reaches these rows.
ALTER TABLE public.site_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_chat_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_chat_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.site_chat_messages FROM PUBLIC, anon, authenticated;

-- Records one visitor message when the limits allow it: per conversation, per IP an hour and per
-- org a day. Opens a conversation when p_session_id is null or not the org's, and then deletes the
-- org's conversations older than p_retention_days (their leads keep the transcript). Returns
-- {status: ok|session_limit|ip_limit|daily_limit, session_id}. One IP's turns are serialised by an
-- advisory lock so parallel requests cannot pass a limit together.
CREATE OR REPLACE FUNCTION public.site_chat_claim_turn(
  p_tenant_id uuid,
  p_session_id uuid,
  p_ip_hash text,
  p_page text,
  p_content text,
  p_max_session_turns integer,
  p_max_ip_turns_hour integer,
  p_max_tenant_turns_day integer,
  p_retention_days integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_session uuid := p_session_id;
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('site_chat:' || p_ip_hash, 0));

  IF v_session IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM site_chat_sessions
    WHERE id = v_session AND tenant_id = p_tenant_id
  ) THEN
    RAISE NOTICE 'site_chat_claim_turn: unknown session %, opening a new one', v_session;
    v_session := NULL;
  END IF;

  SELECT count(*) INTO v_count
  FROM site_chat_messages m
  JOIN site_chat_sessions s ON s.id = m.session_id
  WHERE s.tenant_id = p_tenant_id
    AND s.ip_hash = p_ip_hash
    AND m.role = 'visitor'
    AND m.created_at > now() - interval '1 hour';
  IF v_count >= p_max_ip_turns_hour THEN
    RETURN jsonb_build_object('status', 'ip_limit', 'session_id', v_session);
  END IF;

  SELECT count(*) INTO v_count
  FROM site_chat_messages
  WHERE tenant_id = p_tenant_id
    AND role = 'visitor'
    AND created_at > now() - interval '1 day';
  IF v_count >= p_max_tenant_turns_day THEN
    RETURN jsonb_build_object('status', 'daily_limit', 'session_id', v_session);
  END IF;

  IF v_session IS NULL THEN
    DELETE FROM site_chat_sessions
    WHERE tenant_id = p_tenant_id
      AND created_at < now() - make_interval(days => p_retention_days);
    INSERT INTO site_chat_sessions (tenant_id, ip_hash, page)
    VALUES (p_tenant_id, p_ip_hash, left(p_page, 200))
    RETURNING id INTO v_session;
  ELSE
    SELECT count(*) INTO v_count
    FROM site_chat_messages
    WHERE tenant_id = p_tenant_id AND session_id = v_session AND role = 'visitor';
    IF v_count >= p_max_session_turns THEN
      RETURN jsonb_build_object('status', 'session_limit', 'session_id', v_session);
    END IF;
  END IF;

  INSERT INTO site_chat_messages (tenant_id, session_id, role, content)
  VALUES (p_tenant_id, v_session, 'visitor', p_content);
  UPDATE site_chat_sessions SET updated_at = now()
  WHERE id = v_session AND tenant_id = p_tenant_id;

  RETURN jsonb_build_object('status', 'ok', 'session_id', v_session);
END;
$fn$;

REVOKE ALL ON FUNCTION public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer, integer)
  TO service_role;

-- Claims the conversation's one lead before it is sent. Refuses a conversation that already has
-- one (already), an IP over p_max_ip_leads_hour leads an hour (ip_limit) and a phone that already
-- made a lead in the org in the last p_duplicate_days (duplicate; the conversation is marked so it
-- stops trying). Returns {status: ok|already|ip_limit|duplicate, alert}: alert is false once the
-- org had p_max_alerts_day leads in the last day, so a flood creates leads without WhatsApps.
CREATE OR REPLACE FUNCTION public.site_chat_claim_lead(
  p_tenant_id uuid,
  p_session_id uuid,
  p_phone text,
  p_max_ip_leads_hour integer,
  p_duplicate_days integer,
  p_max_alerts_day integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_ip_hash text;
  v_claimed timestamptz;
  v_count integer;
BEGIN
  SELECT ip_hash, lead_claimed_at INTO v_ip_hash, v_claimed
  FROM site_chat_sessions
  WHERE id = p_session_id AND tenant_id = p_tenant_id;
  IF v_ip_hash IS NULL OR v_claimed IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'already', 'alert', false);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('site_chat:' || v_ip_hash, 0));

  IF EXISTS (
    SELECT 1 FROM site_chat_sessions
    WHERE tenant_id = p_tenant_id
      AND lead_phone = p_phone
      AND lead_claimed_at > now() - make_interval(days => p_duplicate_days)
  ) THEN
    RAISE NOTICE 'site_chat_claim_lead: phone already sent, session % skipped', p_session_id;
    UPDATE site_chat_sessions SET lead_claimed_at = now()
    WHERE id = p_session_id AND tenant_id = p_tenant_id AND lead_claimed_at IS NULL;
    RETURN jsonb_build_object('status', 'duplicate', 'alert', false);
  END IF;

  SELECT count(*) INTO v_count
  FROM site_chat_sessions
  WHERE tenant_id = p_tenant_id
    AND ip_hash = v_ip_hash
    AND lead_phone IS NOT NULL
    AND lead_claimed_at > now() - interval '1 hour';
  IF v_count >= p_max_ip_leads_hour THEN
    RETURN jsonb_build_object('status', 'ip_limit', 'alert', false);
  END IF;

  UPDATE site_chat_sessions SET lead_claimed_at = now(), lead_phone = p_phone
  WHERE id = p_session_id AND tenant_id = p_tenant_id AND lead_claimed_at IS NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'already', 'alert', false);
  END IF;

  SELECT count(*) INTO v_count
  FROM site_chat_sessions
  WHERE tenant_id = p_tenant_id
    AND lead_phone IS NOT NULL
    AND lead_claimed_at > now() - interval '1 day';
  RETURN jsonb_build_object('status', 'ok', 'alert', v_count <= p_max_alerts_day);
END;
$fn$;

REVOKE ALL ON FUNCTION public.site_chat_claim_lead(uuid, uuid, text, integer, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_chat_claim_lead(uuid, uuid, text, integer, integer, integer)
  TO service_role;
