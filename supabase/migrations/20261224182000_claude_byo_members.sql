-- AIOS × Claude: an org admin picks which members may connect their own Claude and from which
-- WhatsApp phone each one writes. A member never sets their own phone, so nobody can point
-- another person's messages at their Claude. Admins keep connecting their own Claude as before,
-- so they are not on the list.
--
-- tenant_claude_members:             who may connect, and the phone the admin set.
-- tenant_claude_member_list(...):    the org's members who are not admins, for the admin's screen.
-- tenant_claude_member_save(...):    an org admin lets a member connect, or changes the phone.
-- tenant_claude_member_remove(...):  an org admin takes it back.
-- tenant_claude_link_save(...), tenant_claude_route_save(...): also for a member on the list,
--                                    whose route takes the phone the admin set.
-- tenant_claude_connection_save(...): both of them in one transaction, for the settings screens.
-- tenant_claude_request_reply(...):  now also takes the connector's user, so a member's Claude
--                                    answers only messages that woke that member's own link, and
--                                    none once that link is disabled.
--
-- Triggers fired: trg_tenant_claude_members_updated_at and trg_tenant_claude_members_stop (new);
-- the updated_at triggers of tenant_claude_routes and tenant_claude_links when a member is removed.
-- Rollback: first DELETE FROM public.tenant_claude_members, whose trigger stops the members'
-- Claudes; then DROP the three member functions, tenant_claude_connection_save, the trigger
-- function, the helper and the table; restore
-- tenant_claude_link_save and tenant_claude_route_save from 20261224120000_claude_byo_per_line and
-- tenant_claude_request_reply from 20261219190000_claude_byo_whatsapp.

CREATE TABLE IF NOT EXISTS public.tenant_claude_members (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  -- The member's own WhatsApp phone, digits only in international form.
  phone text NOT NULL,
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id),
  CONSTRAINT tenant_claude_members_phone_chk CHECK (phone ~ '^[1-9][0-9]{8,14}$'),
  -- One phone belongs to one member of the org, so a sender always means one person.
  CONSTRAINT tenant_claude_members_phone_uq UNIQUE (tenant_id, phone),
  -- Leaving the org ends the permission.
  CONSTRAINT tenant_claude_members_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

COMMENT ON TABLE public.tenant_claude_members IS
  'Org members an admin lets connect their own Claude (AIOS × Claude), and the WhatsApp phone each writes from.';

DROP TRIGGER IF EXISTS trg_tenant_claude_members_updated_at ON public.tenant_claude_members;
CREATE TRIGGER trg_tenant_claude_members_updated_at
  BEFORE UPDATE ON public.tenant_claude_members
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_claude_members ENABLE ROW LEVEL SECURITY;

-- An admin reads their org's list; a member reads only their own row.
DROP POLICY IF EXISTS tenant_claude_members_read ON public.tenant_claude_members;
CREATE POLICY tenant_claude_members_read
  ON public.tenant_claude_members
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id) OR user_id = (SELECT auth.uid()));

-- Writes go only through the functions below.
REVOKE ALL ON TABLE public.tenant_claude_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.tenant_claude_members TO authenticated;
GRANT ALL ON public.tenant_claude_members TO service_role;

-- Off the list, by an admin or by leaving the org, the member's routes and links stop at once. A
-- member who has since become an admin of the org keeps them: they connect without the list.
CREATE OR REPLACE FUNCTION public.tenant_claude_member_stop()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.tenant_users tu
    WHERE tu.tenant_id = OLD.tenant_id AND tu.user_id = OLD.user_id
  ) AND public.tenant_claude_user_is_admin(OLD.tenant_id, OLD.user_id) THEN
    RETURN NULL;
  END IF;
  UPDATE public.tenant_claude_routes r
  SET active = false
  FROM public.tenant_claude_links l
  WHERE l.tenant_id = OLD.tenant_id AND l.user_id = OLD.user_id
    AND r.tenant_id = l.tenant_id AND r.link_id = l.id;
  UPDATE public.tenant_claude_links
  SET status = 'disabled'
  WHERE tenant_id = OLD.tenant_id AND user_id = OLD.user_id;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_member_stop() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_tenant_claude_members_stop ON public.tenant_claude_members;
CREATE TRIGGER trg_tenant_claude_members_stop
  AFTER DELETE ON public.tenant_claude_members
  FOR EACH ROW EXECUTE FUNCTION public.tenant_claude_member_stop();

-- ── The admin's list ───────────────────────────────────────────────────────────────────────

-- Whether a user may connect Claude as an admin: caller_is_tenant_admin for a user other than the
-- caller. Internal to the functions below.
CREATE OR REPLACE FUNCTION public.tenant_claude_user_is_admin(p_tenant_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT public.is_super_admin(p_user_id)
    OR EXISTS (
      SELECT 1 FROM public.tenant_users tu
      WHERE tu.tenant_id = p_tenant_id AND tu.user_id = p_user_id AND lower(tu.role) = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = p_user_id
        AND ur.role = 'owner'
        AND (
          ur.tenant_id = p_tenant_id
          OR (
            ur.tenant_id IS NULL
            AND EXISTS (
              SELECT 1 FROM public.tenant_users tu
              WHERE tu.tenant_id = p_tenant_id AND tu.user_id = p_user_id AND tu.role = 'owner'
            )
          )
        )
    );
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_user_is_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- The org's members who are not admins, each with the phone they may connect from (null: not
-- allowed) and whether their Claude answers on WhatsApp now. Org admins only.
CREATE OR REPLACE FUNCTION public.tenant_claude_member_list(p_tenant_id uuid)
RETURNS TABLE (user_id uuid, full_name text, email text, phone text, connected boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.caller_is_tenant_admin(p_tenant_id), false) THEN
    RAISE EXCEPTION 'tenant_claude_member_list: only an org admin can see who connects Claude';
  END IF;
  RETURN QUERY
  SELECT tu.user_id, p.full_name::text, p.email::text, m.phone,
    EXISTS (
      SELECT 1
      FROM public.tenant_claude_links l
      JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
      WHERE l.tenant_id = p_tenant_id
        AND l.user_id = tu.user_id
        AND l.status <> 'disabled'
        AND r.active
    )
  FROM public.tenant_users tu
  LEFT JOIN public.profiles p ON p.id = tu.user_id
  LEFT JOIN public.tenant_claude_members m ON m.tenant_id = tu.tenant_id AND m.user_id = tu.user_id
  WHERE tu.tenant_id = p_tenant_id
    AND (m.user_id IS NOT NULL OR NOT public.tenant_claude_user_is_admin(p_tenant_id, tu.user_id))
  ORDER BY p.full_name, p.email;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_member_list(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_member_list(uuid) TO authenticated;

-- Lets a member of the caller's org connect their own Claude from this phone. Org admins only.
CREATE OR REPLACE FUNCTION public.tenant_claude_member_save(
  p_tenant_id uuid,
  p_user_id uuid,
  p_phone text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone text := public.carmen_normalize_staff_phone(p_phone);
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.caller_is_tenant_admin(p_tenant_id), false) THEN
    RAISE EXCEPTION 'tenant_claude_member_save: only an org admin can choose who connects Claude';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'tenant_claude_member_save: the user is not a member of this org';
  END IF;
  -- An admin's own routes may list several phones, which this would cut to one.
  IF public.tenant_claude_user_is_admin(p_tenant_id, p_user_id) THEN
    RAISE EXCEPTION 'tenant_claude_member_save: an org admin connects without being on the list';
  END IF;
  IF v_phone IS NULL OR v_phone !~ '^[1-9][0-9]{8,14}$' THEN
    RAISE EXCEPTION 'tenant_claude_member_save: the phone is not valid';
  END IF;

  -- The lock tenant_claude_route_save takes, so a route saved now cannot keep the earlier phone.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  INSERT INTO public.tenant_claude_members (tenant_id, user_id, phone, granted_by)
  VALUES (p_tenant_id, p_user_id, v_phone, auth.uid())
  ON CONFLICT (tenant_id, user_id) DO UPDATE
    SET phone = EXCLUDED.phone,
        granted_by = EXCLUDED.granted_by;

  -- As in tenant_claude_route_save: one phone and word wake one Claude on a line. An admin's
  -- route may already list this phone.
  IF EXISTS (
    SELECT 1
    FROM public.tenant_claude_links l
    JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
    JOIN public.tenant_claude_links k
      ON k.tenant_id = l.tenant_id
      AND k.user_id <> l.user_id
      AND k.integration_id IS NOT DISTINCT FROM l.integration_id
    JOIN public.tenant_claude_routes o ON o.tenant_id = k.tenant_id AND o.link_id = k.id
    WHERE l.tenant_id = p_tenant_id
      AND l.user_id = p_user_id
      AND r.active
      AND r.delivery = 'routine_fire'
      AND o.active
      AND lower(o.wake_word) = lower(r.wake_word)
      AND EXISTS (
        SELECT 1 FROM unnest(o.allowed_phones) AS theirs WHERE right(theirs, 9) = right(v_phone, 9)
      )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_member_save: this phone and wake word already wake another Claude on this line';
  END IF;

  -- Routes the member already has follow the new phone.
  UPDATE public.tenant_claude_routes r
  SET allowed_phones = ARRAY[v_phone]
  FROM public.tenant_claude_links l
  WHERE l.tenant_id = p_tenant_id AND l.user_id = p_user_id
    AND r.tenant_id = l.tenant_id AND r.link_id = l.id
    AND r.delivery = 'routine_fire';
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_member_save(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_member_save(uuid, uuid, text) TO authenticated;

-- Takes the permission back; trg_tenant_claude_members_stop stops the member's Claude. Org admins
-- only.
CREATE OR REPLACE FUNCTION public.tenant_claude_member_remove(
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.caller_is_tenant_admin(p_tenant_id), false) THEN
    RAISE EXCEPTION 'tenant_claude_member_remove: only an org admin can choose who connects Claude';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  DELETE FROM public.tenant_claude_members
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_member_remove(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_member_remove(uuid, uuid) TO authenticated;

-- ── Saving a connection ────────────────────────────────────────────────────────────────────

-- As in 20261224120000_claude_byo_per_line, and also for a member on the admin's list: saves the
-- fire URL and token of the caller's own Claude routine for one line of the org (NULL = any line)
-- to Vault and returns their link id.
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
  IF v_user IS NULL OR NOT (
    COALESCE(public.caller_is_tenant_admin(p_tenant_id), false)
    OR EXISTS (
      SELECT 1 FROM public.tenant_claude_members m
      WHERE m.tenant_id = p_tenant_id AND m.user_id = v_user
    )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: only an org admin or a member they chose can connect Claude';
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

-- As in 20261224120000_claude_byo_per_line, and also for a member on the admin's list: sets the
-- wake word of the caller's own link on this line (NULL = any line) and returns the route id. An
-- admin names the phones; a member's route always takes the phone the admin set for them.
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
  v_admin boolean := COALESCE(public.caller_is_tenant_admin(p_tenant_id), false);
  v_member_phone text;
  v_link uuid;
  v_phones text[];
  v_route uuid;
BEGIN
  -- One save at a time per org, so two people cannot both pass the clash check below, and the
  -- phone read here is the one the admin set last.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  SELECT m.phone INTO v_member_phone FROM public.tenant_claude_members m
  WHERE m.tenant_id = p_tenant_id AND m.user_id = auth.uid();
  IF auth.uid() IS NULL OR NOT (v_admin OR v_member_phone IS NOT NULL) THEN
    RAISE EXCEPTION 'tenant_claude_route_save: only an org admin or a member they chose can set the WhatsApp route';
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

  -- A member writes only from the phone the admin set, whatever the call asked for.
  IF NOT v_admin THEN
    v_phones := ARRAY[v_member_phone];
  END IF;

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

-- Saves the caller's routine and its WhatsApp route together: a refused route leaves the earlier
-- routine in place. Each of the two checks that the caller may.
CREATE OR REPLACE FUNCTION public.tenant_claude_connection_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text,
  p_wake_word text,
  p_allowed_phones text[],
  p_integration_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  -- Taken before the link is written, in the order tenant_claude_member_remove takes them.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  PERFORM public.tenant_claude_link_save(p_tenant_id, p_fire_url, p_fire_token, p_integration_id);
  RETURN public.tenant_claude_route_save(p_tenant_id, p_wake_word, p_allowed_phones, p_integration_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_connection_save(uuid, text, text, text, text[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_connection_save(uuid, text, text, text, text[], uuid) TO authenticated;

-- ── Answering ──────────────────────────────────────────────────────────────────────────────

-- For claude-byo-mcp: when the key matches an open request of the caller's org that woke the
-- caller's own link, still connected, counts one reply and returns the line and chat to answer.
-- Returns no row otherwise, so the caller learns nothing about other requests.
DROP FUNCTION IF EXISTS public.tenant_claude_request_reply(uuid, uuid, text);
CREATE OR REPLACE FUNCTION public.tenant_claude_request_reply(
  p_tenant_id uuid,
  p_user_id uuid,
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
  FROM public.tenant_claude_routes rt
  JOIN public.tenant_claude_links l ON l.tenant_id = rt.tenant_id AND l.id = rt.link_id
  WHERE r.id = p_request_id
    AND r.tenant_id = p_tenant_id
    AND rt.id = r.route_id
    AND rt.tenant_id = p_tenant_id
    AND l.user_id = p_user_id
    AND l.status <> 'disabled'
    AND r.reply_key_hash = encode(sha256(convert_to(coalesce(p_reply_key, ''), 'UTF8')), 'hex')
    AND r.expires_at > now()
    AND r.replies < 5
  RETURNING r.integration_id, r.chat_phone;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, uuid, text) TO service_role;
