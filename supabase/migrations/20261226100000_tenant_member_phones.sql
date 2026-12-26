-- An org's own Claude learns who wrote a WhatsApp message only from a phone an org admin set.
-- Until now the routine was told "unknown" for anyone, admins included, because no phone in AIOS
-- is verified: a profile phone is typed by its owner, and a campaigner row is matched by name.
-- An admin now sets the WhatsApp phone of any member, admins included, and only that phone (or
-- the one set in tenant_claude_members) names the sender. It names; it grants nothing: the phone
-- opens no route, tool or data, and the routine still decides what to do for that person.
--
-- tenant_member_phones:              the phone an admin set for a member of the org.
-- tenant_member_phone_list(...):     every member of the org with that phone, org admins only.
-- tenant_member_phone_save(...):     an org admin sets or changes a member's phone.
-- tenant_member_phone_remove(...):   an org admin clears it.
-- tenant_claude_sender_label(...):   who a phone is in an org, as the routine is told it.
-- tenant_claude_whatsapp_fire(...):  as in 20261224120000_claude_byo_per_line, and the message
--                                    names a member by their admin-set phone; a name WhatsApp
--                                    gave is marked as not verified.
--
-- Triggers fired: trg_tenant_member_phones_updated_at (new).
-- Rollback: DROP the four new functions and the table; restore tenant_claude_whatsapp_fire from
-- 20261224120000_claude_byo_per_line.

CREATE TABLE IF NOT EXISTS public.tenant_member_phones (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  -- The member's own WhatsApp phone, digits only in international form.
  phone text NOT NULL,
  set_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id),
  CONSTRAINT tenant_member_phones_phone_chk CHECK (phone ~ '^[1-9][0-9]{8,14}$'),
  -- One phone is one member of the org, so a sender always means one person.
  CONSTRAINT tenant_member_phones_phone_uq UNIQUE (tenant_id, phone),
  -- Leaving the org removes the phone.
  CONSTRAINT tenant_member_phones_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

COMMENT ON TABLE public.tenant_member_phones IS
  'The WhatsApp phone an org admin set for a member; it only names the sender to the org''s Claude.';

DROP TRIGGER IF EXISTS trg_tenant_member_phones_updated_at ON public.tenant_member_phones;
CREATE TRIGGER trg_tenant_member_phones_updated_at
  BEFORE UPDATE ON public.tenant_member_phones
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_member_phones ENABLE ROW LEVEL SECURITY;

-- An admin reads their org's phones; a member reads only their own.
DROP POLICY IF EXISTS tenant_member_phones_read ON public.tenant_member_phones;
CREATE POLICY tenant_member_phones_read
  ON public.tenant_member_phones
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id) OR user_id = (SELECT auth.uid()));

-- Writes go only through the functions below.
REVOKE ALL ON TABLE public.tenant_member_phones FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.tenant_member_phones TO authenticated;
GRANT ALL ON public.tenant_member_phones TO service_role;

-- Every member of the org, admins included, with the phone an admin set (null: none). Org admins
-- only.
CREATE OR REPLACE FUNCTION public.tenant_member_phone_list(p_tenant_id uuid)
RETURNS TABLE (user_id uuid, full_name text, email text, phone text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.caller_is_tenant_admin(p_tenant_id), false) THEN
    RAISE EXCEPTION 'tenant_member_phone_list: only an org admin can see the members'' phones';
  END IF;
  RETURN QUERY
  SELECT tu.user_id, p.full_name::text, p.email::text, m.phone
  FROM public.tenant_users tu
  LEFT JOIN public.profiles p ON p.id = tu.user_id
  LEFT JOIN public.tenant_member_phones m ON m.tenant_id = tu.tenant_id AND m.user_id = tu.user_id
  WHERE tu.tenant_id = p_tenant_id
  ORDER BY p.full_name, p.email;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_phone_list(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_member_phone_list(uuid) TO authenticated;

-- Sets the phone of a member of the caller's org. Org admins only.
CREATE OR REPLACE FUNCTION public.tenant_member_phone_save(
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
    RAISE EXCEPTION 'tenant_member_phone_save: only an org admin can set a member''s phone';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'tenant_member_phone_save: the user is not a member of this org';
  END IF;
  IF v_phone IS NULL OR v_phone !~ '^[1-9][0-9]{8,14}$' THEN
    RAISE EXCEPTION 'tenant_member_phone_save: the phone is not valid';
  END IF;
  -- The member list of AIOS × Claude names a phone too; one phone must stay one person.
  IF EXISTS (
    SELECT 1 FROM public.tenant_claude_members c
    WHERE c.tenant_id = p_tenant_id AND c.phone = v_phone AND c.user_id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'tenant_member_phone_save: this phone belongs to another member of the org';
  END IF;
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone, set_by)
  VALUES (p_tenant_id, p_user_id, v_phone, auth.uid())
  ON CONFLICT (tenant_id, user_id) DO UPDATE
    SET phone = EXCLUDED.phone,
        set_by = EXCLUDED.set_by;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_phone_save(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_member_phone_save(uuid, uuid, text) TO authenticated;

-- Clears a member's phone. Org admins only.
CREATE OR REPLACE FUNCTION public.tenant_member_phone_remove(p_tenant_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.caller_is_tenant_admin(p_tenant_id), false) THEN
    RAISE EXCEPTION 'tenant_member_phone_remove: only an org admin can set a member''s phone';
  END IF;
  DELETE FROM public.tenant_member_phones
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_phone_remove(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_member_phone_remove(uuid, uuid) TO authenticated;

-- Who wrote from this phone in the org, as the routine is told it: a member by a phone an admin
-- set (here or in tenant_claude_members, whole number only) with their name and whether they
-- manage the org; else the name WhatsApp gave, marked as not verified; else "unknown". Internal.
CREATE OR REPLACE FUNCTION public.tenant_claude_sender_label(
  p_tenant_id uuid,
  p_phone text,
  p_whatsapp_name text
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  WITH member AS (
    SELECT DISTINCT x.user_id
    FROM (
      SELECT m.user_id FROM public.tenant_member_phones m
      WHERE m.tenant_id = p_tenant_id AND m.phone = p_phone
      UNION ALL
      SELECT c.user_id FROM public.tenant_claude_members c
      WHERE c.tenant_id = p_tenant_id AND c.phone = p_phone
    ) x
    JOIN public.tenant_users tu ON tu.tenant_id = p_tenant_id AND tu.user_id = x.user_id
  )
  SELECT CASE
    -- Two members on one phone would be a guess, so neither is named.
    WHEN (SELECT count(*) FROM member) = 1 THEN (
      SELECT format(
        '%s, %s (verified: the phone an org admin set for this member)',
        coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'a member'),
        CASE WHEN public.tenant_claude_user_is_admin(p_tenant_id, member.user_id)
          THEN 'an admin of the org' ELSE 'a member of the org' END
      )
      FROM member LEFT JOIN public.profiles p ON p.id = member.user_id
    )
    WHEN nullif(btrim(p_whatsapp_name), '') IS NOT NULL
      THEN format('%s (name from WhatsApp, not verified)', btrim(p_whatsapp_name))
    ELSE 'unknown'
  END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_sender_label(uuid, text, text) FROM PUBLIC, anon, authenticated;

-- ── tenant_claude_whatsapp_fire ────────────────────────────────────────────────────────────

-- As in 20261224120000_claude_byo_per_line; the sender is named by tenant_claude_sender_label.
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
    public.tenant_claude_sender_label(v_route.tenant_id, v_phone, p_sender_name),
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
