-- AIOS × Claude: a connection per WhatsApp line.
--
-- Until now each org user had one Claude routine, whatever line the message came in on. A user can
-- now connect a different routine (so a different Claude project) to each line of the org, each with
-- its own wake word and phones: "זומי" on one number and "כרמן" on another.
--
-- tenant_claude_links.integration_id: the line; NULL keeps today's meaning, any line of the org.
-- tenant_claude_link_save, tenant_claude_route_save: take the line. The new argument is last and
--   optional, so the screen deployed before this migration keeps working.
-- tenant_claude_route_save: writes only the routes of the caller's own links, so two admins can use
--   the same word on a line, each from their own phones.
-- tenant_claude_whatsapp_fire: refuses a route that is connected to another line.
--
-- Access: who may save (org admins who are members) and who may fire (service role) is unchanged.
-- Rollback: delete links whose integration_id is set, restore the three functions from
-- 20261219190000 and the two unique indexes from 20261207000000, then drop the column.

-- ── tenant_claude_links: one per user and line ─────────────────────────────────────────────

ALTER TABLE public.tenant_claude_links
  ADD COLUMN IF NOT EXISTS integration_id uuid REFERENCES public.tenant_integrations(id) ON DELETE CASCADE;

COMMENT ON COLUMN public.tenant_claude_links.integration_id IS
  'The WhatsApp line this routine answers on; NULL = any line of the org.';

DROP INDEX IF EXISTS public.tenant_claude_links_user_uq;
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_links_user_line_uq
  ON public.tenant_claude_links (tenant_id, user_id, integration_id) NULLS NOT DISTINCT;

CREATE INDEX IF NOT EXISTS tenant_claude_links_integration_idx
  ON public.tenant_claude_links (integration_id);

-- ── tenant_claude_routes: the same word may wake different lines ───────────────────────────

-- The word stays unique per org only for routes without a link (cli_session); a routine route's
-- clashes are per line and phone, checked in tenant_claude_route_save.
DROP INDEX IF EXISTS public.tenant_claude_routes_wake_word_uq;
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_routes_wake_word_uq
  ON public.tenant_claude_routes (tenant_id, lower(wake_word))
  WHERE link_id IS NULL;

CREATE INDEX IF NOT EXISTS tenant_claude_routes_link_idx
  ON public.tenant_claude_routes (tenant_id, link_id);

-- ── tenant_claude_link_save ────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.tenant_claude_link_save(uuid, text, text);

-- An org admin saves the fire URL and token of their own Claude routine for one line of the org
-- (NULL = any line) and gets their link id. Both go to Vault under names tied to the org, user and
-- line; the token is never returned or written to a table. The org must have claude_byo_enabled.
CREATE OR REPLACE FUNCTION public.tenant_claude_link_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text,
  p_integration_id uuid DEFAULT NULL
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
  IF p_integration_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.tenant_integrations ti
    WHERE ti.id = p_integration_id
      AND ti.tenant_id = p_tenant_id
      AND ti.integration_type = 'manus_wa'
      AND ti.is_active
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: this is not an active WhatsApp line of the org';
  END IF;
  p_fire_url := btrim(coalesce(p_fire_url, ''));
  p_fire_token := btrim(coalesce(p_fire_token, ''));
  IF p_fire_url !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' THEN
    RAISE EXCEPTION 'tenant_claude_link_save: the URL is not a Claude routine fire URL';
  END IF;
  IF char_length(p_fire_token) NOT BETWEEN 20 AND 1024 OR p_fire_token ~ '\s' THEN
    RAISE EXCEPTION 'tenant_claude_link_save: the token does not look like a routine token';
  END IF;

  v_suffix := replace(p_tenant_id::text, '-', '') || '_' || left(replace(v_user::text, '-', ''), 12)
    || coalesce('_' || left(replace(p_integration_id::text, '-', ''), 12), '');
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

  INSERT INTO public.tenant_claude_links (tenant_id, user_id, integration_id, label, fire_url_secret, fire_token_secret, status)
  VALUES (p_tenant_id, v_user, p_integration_id, 'WhatsApp', v_url_name, v_token_name, 'pending')
  ON CONFLICT (tenant_id, user_id, integration_id) DO UPDATE
    SET fire_url_secret = EXCLUDED.fire_url_secret,
        fire_token_secret = EXCLUDED.fire_token_secret,
        status = 'pending'
  RETURNING id INTO v_link;
  RETURN v_link;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_link_save(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_link_save(uuid, text, text, uuid) TO authenticated;

-- ── tenant_claude_route_save ───────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.tenant_claude_route_save(uuid, text, text[]);

-- An org admin sets the wake word and the WhatsApp phones that may wake their own link on this
-- line (NULL = any line), and gets the route id. Phones keep their digits only; an empty list
-- stops WhatsApp routing. A phone and word that already wake another link on the same line are
-- refused, since the message could not tell the two apart.
CREATE OR REPLACE FUNCTION public.tenant_claude_route_save(
  p_tenant_id uuid,
  p_wake_word text,
  p_allowed_phones text[],
  p_integration_id uuid DEFAULT NULL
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
  WHERE tenant_id = p_tenant_id
    AND user_id = auth.uid()
    AND integration_id IS NOT DISTINCT FROM p_integration_id;
  IF v_link IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_route_save: save your Claude routine first';
  END IF;
  p_wake_word := btrim(coalesce(p_wake_word, ''));
  SELECT coalesce(array_agg(DISTINCT d) FILTER (WHERE d ~ '^[0-9]{9,15}$'), '{}')
  INTO v_phones
  FROM unnest(coalesce(p_allowed_phones, '{}')) AS p(raw), regexp_replace(p.raw, '\D', '', 'g') AS d;

  -- One save at a time per org, so two admins cannot both pass the check below.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  IF EXISTS (
    SELECT 1
    FROM public.tenant_claude_routes r
    JOIN public.tenant_claude_links k ON k.id = r.link_id AND k.tenant_id = r.tenant_id
    WHERE r.tenant_id = p_tenant_id
      AND r.active
      AND r.link_id <> v_link
      AND lower(r.wake_word) = lower(p_wake_word)
      AND k.integration_id IS NOT DISTINCT FROM p_integration_id
      -- The last 9 digits, so 050… and 97250… are the same phone.
      AND EXISTS (
        SELECT 1 FROM unnest(r.allowed_phones) AS theirs, unnest(v_phones) AS mine
        WHERE right(theirs, 9) = right(mine, 9)
      )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_route_save: this phone and wake word already wake another Claude on this line';
  END IF;

  -- A connection for one line takes over from the caller's own any-line one with the same word,
  -- which would otherwise keep answering on the other lines.
  IF p_integration_id IS NOT NULL THEN
    UPDATE public.tenant_claude_routes r
    SET active = false
    FROM public.tenant_claude_links k
    WHERE r.tenant_id = p_tenant_id
      AND k.id = r.link_id
      AND k.tenant_id = p_tenant_id
      AND k.user_id = auth.uid()
      AND k.integration_id IS NULL
      AND lower(r.wake_word) = lower(p_wake_word);
  END IF;

  -- One live route per link: the word saved now replaces the link's earlier one.
  SELECT id INTO v_route FROM public.tenant_claude_routes
  WHERE tenant_id = p_tenant_id AND link_id = v_link
  ORDER BY active DESC, updated_at DESC, id
  LIMIT 1;
  IF v_route IS NULL THEN
    INSERT INTO public.tenant_claude_routes (tenant_id, link_id, wake_word, label, delivery, allowed_phones, active)
    VALUES (p_tenant_id, v_link, p_wake_word, left(p_wake_word, 32), 'routine_fire', v_phones, true)
    RETURNING id INTO v_route;
  ELSE
    UPDATE public.tenant_claude_routes
    SET wake_word = p_wake_word,
        label = left(p_wake_word, 32),
        allowed_phones = v_phones,
        active = true
    WHERE id = v_route AND tenant_id = p_tenant_id;
    UPDATE public.tenant_claude_routes
    SET active = false
    WHERE tenant_id = p_tenant_id AND link_id = v_link AND id <> v_route AND active;
  END IF;
  RETURN v_route;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_route_save(uuid, text, text[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_route_save(uuid, text, text[], uuid) TO authenticated;

-- ── tenant_claude_whatsapp_fire ────────────────────────────────────────────────────────────

-- Opens a request for a WhatsApp message on the route's own line and fires the route's routine
-- with the message and the request's one-time reply key. Returns the request id. Raises when the
-- line is not the route's org's or the route is connected to another line, the route is off or not
-- a routine route, or the fire itself raises (switch off, link disabled, Vault secret missing).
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

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_links k
    WHERE k.id = v_route.link_id
      AND k.tenant_id = v_route.tenant_id
      AND (k.integration_id IS NULL OR k.integration_id = p_integration_id)
  ) THEN
    RAISE EXCEPTION 'tenant_claude_whatsapp_fire: route % is connected to another line', p_route_id;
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
