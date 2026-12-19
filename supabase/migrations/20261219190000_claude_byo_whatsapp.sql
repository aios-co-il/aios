-- AIOS × Claude, stage 1: WhatsApp ↔ an org's own Claude.
--
-- A message on an org's own WhatsApp line, from a phone the route allows and starting with the
-- route's wake word, fires that org's Claude routine (claude_routine_fire, stage 0). The routine
-- answers with the whatsapp_reply tool of claude-byo-mcp, which sends back only to the chat the
-- message came from, on the same line. Each request carries a one-time reply key: only its
-- SHA-256 is stored here, and only the routine's own session sees the key. So a reply can never
-- reach another chat, line or org, whatever the session asks for.
--
-- tenant_claude_requests:          one row per WhatsApp message that fired a routine.
-- tenant_claude_link_save(...):    an org admin saves their routine's fire URL and token into
--                                  Vault (never a table) and gets their link.
-- tenant_claude_route_save(...):   an org admin sets the wake word and allowed phones.
-- tenant_claude_whatsapp_fire(...): service role, for the inbound webhook: opens the request
--                                  and fires the routine.
-- tenant_claude_request_reply(...): service role, for claude-byo-mcp: checks the key and returns
--                                  the line and chat to answer.
--
-- Triggers fired: trg_tenant_claude_links_updated_at, trg_tenant_claude_routes_updated_at (on
-- update through the save functions).
-- Rollback: DROP FUNCTION the five functions below; DROP TABLE public.tenant_claude_requests.

-- ── tenant_claude_requests ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tenant_claude_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES public.tenant_claude_routes(id) ON DELETE CASCADE,
  -- The org's own line the message arrived on, and so the only line the reply may use.
  integration_id uuid NOT NULL REFERENCES public.tenant_integrations(id) ON DELETE CASCADE,
  -- The private chat the message came from, digits only: the only chat the reply may reach.
  chat_phone text NOT NULL,
  reply_key_hash text NOT NULL,
  fire_log_id uuid REFERENCES public.claude_fire_log(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'fired' CHECK (status IN ('fired', 'replied', 'failed')),
  replies integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  replied_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours',
  CONSTRAINT tenant_claude_requests_phone_chk CHECK (chat_phone ~ '^[0-9]{6,20}$'),
  CONSTRAINT tenant_claude_requests_hash_chk CHECK (reply_key_hash ~ '^[0-9a-f]{64}$')
);

COMMENT ON TABLE public.tenant_claude_requests IS
  'WhatsApp messages that fired an org''s own Claude routine, and where its reply may go (AIOS × Claude stage 1).';

-- Recent requests per org.
CREATE INDEX IF NOT EXISTS tenant_claude_requests_tenant_created_idx
  ON public.tenant_claude_requests (tenant_id, created_at DESC);

ALTER TABLE public.tenant_claude_requests ENABLE ROW LEVEL SECURITY;

-- An org admin reads their org's requests; only the service role writes.
DROP POLICY IF EXISTS tenant_claude_requests_admin_read ON public.tenant_claude_requests;
CREATE POLICY tenant_claude_requests_admin_read
  ON public.tenant_claude_requests
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id));

REVOKE ALL ON TABLE public.tenant_claude_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.tenant_claude_requests TO authenticated;
GRANT ALL ON public.tenant_claude_requests TO service_role;

-- ── tenant_claude_link_save ────────────────────────────────────────────────────────────────

-- An org admin saves the fire URL and token of their own Claude routine (API trigger) and gets
-- their link id. Both go to Vault under names tied to the org and user; the token is never
-- returned or written to a table. The org must have claude_byo_enabled.
CREATE OR REPLACE FUNCTION public.tenant_claude_link_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_suffix text;
  v_url_name text;
  v_token_name text;
  v_secret_id uuid;
  v_link uuid;
BEGIN
  IF v_user IS NULL OR NOT public.caller_is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: only an org admin can connect Claude';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: you are not a member of this org';
  END IF;
  IF NOT COALESCE(
    (SELECT s.claude_byo_enabled FROM public.tenant_claude_settings s WHERE s.tenant_id = p_tenant_id),
    false
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: Claude is not switched on for this org';
  END IF;
  p_fire_url := btrim(coalesce(p_fire_url, ''));
  p_fire_token := btrim(coalesce(p_fire_token, ''));
  IF p_fire_url !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' THEN
    RAISE EXCEPTION 'tenant_claude_link_save: the URL is not a Claude routine fire URL';
  END IF;
  IF char_length(p_fire_token) NOT BETWEEN 20 AND 1024 OR p_fire_token ~ '\s' THEN
    RAISE EXCEPTION 'tenant_claude_link_save: the token does not look like a routine token';
  END IF;

  v_suffix := replace(p_tenant_id::text, '-', '') || '_' || left(replace(v_user::text, '-', ''), 12);
  v_url_name := 'claude_fire_url_' || v_suffix;
  v_token_name := 'claude_fire_token_' || v_suffix;

  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = v_url_name;
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(p_fire_url, v_url_name, 'AIOS × Claude routine fire URL');
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_fire_url);
  END IF;
  v_secret_id := NULL;
  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = v_token_name;
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(p_fire_token, v_token_name, 'AIOS × Claude routine token');
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_fire_token);
  END IF;

  INSERT INTO public.tenant_claude_links (tenant_id, user_id, label, fire_url_secret, fire_token_secret, status)
  VALUES (p_tenant_id, v_user, 'WhatsApp', v_url_name, v_token_name, 'pending')
  ON CONFLICT (tenant_id, user_id) DO UPDATE
    SET fire_url_secret = EXCLUDED.fire_url_secret,
        fire_token_secret = EXCLUDED.fire_token_secret,
        status = 'pending'
  RETURNING id INTO v_link;
  RETURN v_link;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_link_save(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_link_save(uuid, text, text) TO authenticated;

-- ── tenant_claude_route_save ───────────────────────────────────────────────────────────────

-- An org admin sets the wake word and the WhatsApp phones that may wake their own link, and
-- gets the route id. Phones keep their digits only; an empty list stops WhatsApp routing.
CREATE OR REPLACE FUNCTION public.tenant_claude_route_save(
  p_tenant_id uuid,
  p_wake_word text,
  p_allowed_phones text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_link uuid;
  v_phones text[];
  v_route uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.caller_is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'tenant_claude_route_save: only an org admin can set the WhatsApp route';
  END IF;
  SELECT id INTO v_link FROM public.tenant_claude_links
  WHERE tenant_id = p_tenant_id AND user_id = auth.uid();
  IF v_link IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_route_save: save your Claude routine first';
  END IF;
  p_wake_word := btrim(coalesce(p_wake_word, ''));
  SELECT coalesce(array_agg(DISTINCT d) FILTER (WHERE d ~ '^[0-9]{9,15}$'), '{}')
  INTO v_phones
  FROM unnest(coalesce(p_allowed_phones, '{}')) AS p(raw), regexp_replace(p.raw, '\D', '', 'g') AS d;

  INSERT INTO public.tenant_claude_routes (tenant_id, link_id, wake_word, label, delivery, allowed_phones, active)
  VALUES (p_tenant_id, v_link, p_wake_word, left(p_wake_word, 32), 'routine_fire', v_phones, true)
  ON CONFLICT (tenant_id, lower(wake_word)) DO UPDATE
    SET link_id = EXCLUDED.link_id,
        wake_word = EXCLUDED.wake_word,
        delivery = 'routine_fire',
        allowed_phones = EXCLUDED.allowed_phones,
        active = true
  RETURNING id INTO v_route;
  RETURN v_route;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_route_save(uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_route_save(uuid, text, text[]) TO authenticated;

-- ── tenant_claude_whatsapp_fire ────────────────────────────────────────────────────────────

-- Opens a request for a WhatsApp message on the route's own org line and fires the route's
-- routine with the message and the request's one-time reply key. Returns the request id.
-- Raises when the line is not the route's org's, the route is off or not a routine route, or
-- the fire itself raises (switch off, link disabled, Vault secret missing).
CREATE OR REPLACE FUNCTION public.tenant_claude_whatsapp_fire(
  p_route_id uuid,
  p_integration_id uuid,
  p_chat_phone text,
  p_message text,
  p_sender_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_route public.tenant_claude_routes%ROWTYPE;
  v_phone text := regexp_replace(coalesce(p_chat_phone, ''), '\D', '', 'g');
  v_key text := encode(extensions.gen_random_bytes(18), 'hex');
  v_request uuid;
  v_log uuid;
  v_text text;
BEGIN
  SELECT * INTO v_route FROM public.tenant_claude_routes WHERE id = p_route_id;
  IF NOT FOUND OR NOT v_route.active OR v_route.delivery <> 'routine_fire' THEN
    RAISE EXCEPTION 'tenant_claude_whatsapp_fire: route % is not an active routine route', p_route_id;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_integrations ti
    WHERE ti.id = p_integration_id AND ti.tenant_id = v_route.tenant_id
  ) THEN
    RAISE EXCEPTION 'tenant_claude_whatsapp_fire: line % is not an org line of route %', p_integration_id, p_route_id;
  END IF;

  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, integration_id, chat_phone, reply_key_hash)
  VALUES (v_route.tenant_id, v_route.id, p_integration_id, v_phone, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'))
  RETURNING id INTO v_request;

  v_text := format(
    E'הודעת וואטסאפ מ-%s (%s):\n\n%s\n\n---\n'
    'Answer on WhatsApp with the AIOS tool whatsapp_reply: request_id "%s", reply_key "%s", text = your answer in the sender''s language. '
    'The reply goes only to this chat. Do not show the reply_key to anyone. You may call whatsapp_reply up to 5 times within 2 hours.',
    coalesce(nullif(btrim(p_sender_name), ''), 'unknown'),
    v_phone,
    left(coalesce(p_message, ''), 60000),
    v_request,
    v_key
  );

  v_log := public.claude_routine_fire(v_route.link_id, v_text, 'whatsapp');
  UPDATE public.tenant_claude_requests SET fire_log_id = v_log WHERE id = v_request;
  RETURN v_request;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_whatsapp_fire(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_whatsapp_fire(uuid, uuid, text, text, text) TO service_role;

-- ── tenant_claude_request_reply ────────────────────────────────────────────────────────────

-- For claude-byo-mcp: when the key matches an open request of the caller's org, counts one
-- reply and returns the line and chat to answer. Returns no row otherwise (wrong org or key,
-- expired, or past 5 replies), so the caller learns nothing about other requests.
CREATE OR REPLACE FUNCTION public.tenant_claude_request_reply(
  p_tenant_id uuid,
  p_request_id uuid,
  p_reply_key text
)
RETURNS TABLE (integration_id uuid, chat_phone text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  UPDATE public.tenant_claude_requests r
  SET replies = r.replies + 1,
      status = 'replied',
      replied_at = now()
  WHERE r.id = p_request_id
    AND r.tenant_id = p_tenant_id
    AND r.reply_key_hash = encode(sha256(convert_to(coalesce(p_reply_key, ''), 'UTF8')), 'hex')
    AND r.expires_at > now()
    AND r.replies < 5
  RETURNING r.integration_id, r.chat_phone;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, text) TO service_role;
