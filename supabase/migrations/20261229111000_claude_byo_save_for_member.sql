-- AIOS × Claude: a super admin saves a Claude connection for a member of an org. The connection
-- belongs to that member, the one signed in to the AIOS connector in Claude, so the member's
-- Claude answers. Until now it could only be saved from the member's own user.
--
-- Who may do it: only a super admin, and only for a current member of that org who may connect
-- Claude (an org admin, or a member on the admin's list). Without p_for_user_id every function
-- works for the caller as before, with the same permissions.
--
-- tenant_claude_links.saved_by:       who saved the connection last.
-- tenant_claude_save_user(...):       whose connection a save is for, or refuses. Internal.
-- tenant_claude_phone(...):           a phone as the WhatsApp delivery compares it. Internal.
-- tenant_member_phone_save(...):      as in 20261226100000_tenant_member_phones, storing that form.
-- tenant_claude_link_save(...), tenant_claude_route_save(...), tenant_claude_connection_save(...):
--   as in 20261224182000_claude_byo_members, with an optional p_for_user_id. The earlier signatures
--   are dropped, so a call without it stays unambiguous. A save without phones keeps the saved ones.
--
-- A saved connection also answers its member's in-app chat (20261225000000_claude_byo_app_chat),
-- also when a super admin saved it for them.
--
-- Triggers fired: none by the migration.
-- Rollback: DROP the three functions with p_for_user_id, tenant_claude_save_user, tenant_claude_phone and the column;
-- restore the three from 20261224182000_claude_byo_members and tenant_member_phone_save from
-- 20261226100000_tenant_member_phones. Saved connections stay valid.

ALTER TABLE public.tenant_claude_links
  ADD COLUMN IF NOT EXISTS saved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.tenant_claude_links.saved_by IS
  'The user who saved the connection last: its owner, or a super admin for them. Null: saved before this column.';

-- The user a connection is saved for: the caller, or the member a super admin names. Refuses
-- anyone who may not connect Claude in this org.
CREATE OR REPLACE FUNCTION public.tenant_claude_save_user(p_tenant_id uuid, p_for_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_caller uuid := auth.uid();
  v_user uuid := COALESCE(p_for_user_id, v_caller);
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_save_user: sign in to connect Claude';
  END IF;
  IF v_user <> v_caller THEN
    IF NOT COALESCE(public.is_super_admin(v_caller), false) THEN
      RAISE EXCEPTION 'tenant_claude_save_user: only a super admin can connect Claude for another user';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = v_user
    ) THEN
      RAISE EXCEPTION 'tenant_claude_save_user: the user is not a member of this org';
    END IF;
  END IF;
  IF NOT (
    COALESCE(public.tenant_claude_user_is_admin(p_tenant_id, v_user), false)
    OR EXISTS (
      SELECT 1 FROM public.tenant_claude_members m
      WHERE m.tenant_id = p_tenant_id AND m.user_id = v_user
    )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_save_user: only an org admin or a member they chose can connect Claude';
  END IF;
  RETURN v_user;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_save_user(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- As normalizeNotifyPhone (_shared/carmen-notify-target/phone.ts), which decides whether a sender
-- is on a route: 050…, 00972…, 9720… and 97250… are one phone, and another country's is not.
CREATE OR REPLACE FUNCTION public.tenant_claude_phone(p_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
  SELECT regexp_replace(
    CASE
      WHEN d LIKE '00%' THEN substr(d, 3)
      WHEN d LIKE '0%' AND length(d) >= 9 THEN '972' || substr(d, 2)
      ELSE d
    END, '^9720', '972')
  FROM regexp_replace(p_phone, '\D', '', 'g') AS d;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_phone(text) FROM PUBLIC, anon, authenticated;

-- Sets the phone of a member of the caller's org. Org admins only. As before, but stored in
-- one form (tenant_claude_phone), so +972 (0)50… and 050… are one phone and one person.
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
  v_phone text := public.tenant_claude_phone(public.carmen_normalize_staff_phone(p_phone));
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
    WHERE c.tenant_id = p_tenant_id AND public.tenant_claude_phone(c.phone) = v_phone AND c.user_id <> p_user_id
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

DROP FUNCTION IF EXISTS public.tenant_claude_connection_save(uuid, text, text, text, text[], uuid);
DROP FUNCTION IF EXISTS public.tenant_claude_route_save(uuid, text, text[], uuid);
DROP FUNCTION IF EXISTS public.tenant_claude_link_save(uuid, text, text, uuid);

-- Saves the fire URL and token of a user's own Claude routine for one line of the org (NULL = any
-- line) to Vault and returns their link id. The user is the caller, or p_for_user_id.
CREATE OR REPLACE FUNCTION public.tenant_claude_link_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text,
  p_integration_id uuid DEFAULT NULL,
  p_for_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := public.tenant_claude_save_user(p_tenant_id, p_for_user_id);
  v_suffix text;
  v_url_name text;
  v_token_name text;
  v_secret_id uuid;
  v_link uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_save: the user is not a member of this org';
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

  INSERT INTO public.tenant_claude_links (tenant_id, user_id, integration_id, label, fire_url_secret, fire_token_secret, status, saved_by)
  VALUES (p_tenant_id, v_user, p_integration_id, 'WhatsApp', v_url_name, v_token_name, 'pending', auth.uid())
  ON CONFLICT (tenant_id, user_id, integration_id) DO UPDATE
    SET fire_url_secret = EXCLUDED.fire_url_secret,
        fire_token_secret = EXCLUDED.fire_token_secret,
        status = 'pending',
        saved_by = EXCLUDED.saved_by
  RETURNING id INTO v_link;
  RETURN v_link;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_link_save(uuid, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_link_save(uuid, text, text, uuid, uuid) TO authenticated;

-- Sets the wake word of that user's link on this line (NULL = any line) and returns the route id.
-- An admin's route takes the phones named, or keeps the saved ones when none are given (NULL);
-- a phone it did not have must be the one an admin set for that same user (tenant_member_phones),
-- since the routine answers with that user's permissions. A member's route always takes the phone the admin set.
CREATE OR REPLACE FUNCTION public.tenant_claude_route_save(
  p_tenant_id uuid,
  p_wake_word text,
  p_allowed_phones text[] DEFAULT NULL,
  p_integration_id uuid DEFAULT NULL,
  p_for_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid;
  v_admin boolean;
  v_member_phone text;
  v_link uuid;
  v_phones text[];
  v_route uuid;
  v_saved text[];
BEGIN
  -- One save at a time per org, so two people cannot both pass the clash check below, and the
  -- phone read here is the one the admin set last.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  v_user := public.tenant_claude_save_user(p_tenant_id, p_for_user_id);
  v_admin := public.tenant_claude_user_is_admin(p_tenant_id, v_user);
  SELECT m.phone INTO v_member_phone FROM public.tenant_claude_members m
  WHERE m.tenant_id = p_tenant_id AND m.user_id = v_user;
  SELECT id INTO v_link FROM public.tenant_claude_links
  WHERE tenant_id = p_tenant_id
    AND user_id = v_user
    AND integration_id IS NOT DISTINCT FROM p_integration_id;
  IF v_link IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_route_save: save your Claude routine first';
  END IF;
  -- One live route per link: the word saved now replaces the link's earlier one.
  SELECT id, allowed_phones INTO v_route, v_saved FROM public.tenant_claude_routes
  WHERE tenant_id = p_tenant_id AND link_id = v_link
  ORDER BY active DESC, updated_at DESC, id
  LIMIT 1;

  p_wake_word := btrim(coalesce(p_wake_word, ''));
  SELECT coalesce(array_agg(DISTINCT d) FILTER (WHERE d ~ '^[0-9]{9,15}$'), '{}')
  INTO v_phones
  FROM unnest(coalesce(p_allowed_phones, '{}')) AS p(raw), regexp_replace(p.raw, '\D', '', 'g') AS d;

  -- A member writes only from the phone the admin set, whatever the call asked for.
  IF NOT v_admin THEN
    v_phones := ARRAY[v_member_phone];
  ELSIF p_allowed_phones IS NULL THEN
    -- Read under the lock, so a phone closed since the screen loaded stays closed.
    v_phones := coalesce(v_saved, '{}');
  ELSIF EXISTS (
    SELECT 1 FROM unnest(v_phones) AS mine
    WHERE NOT EXISTS (
      SELECT 1 FROM unnest(v_saved) AS kept
      WHERE public.tenant_claude_phone(kept) = public.tenant_claude_phone(mine)
    ) AND NOT EXISTS (
      SELECT 1 FROM public.tenant_member_phones m
      WHERE m.tenant_id = p_tenant_id AND m.user_id = v_user
        AND public.tenant_claude_phone(m.phone) = public.tenant_claude_phone(mine)
    )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_route_save: only the phone an admin set for the member whose Claude it is can be opened';
  END IF;
  -- A saved connection may have every phone closed; a new one without any would never wake.
  IF v_route IS NULL AND cardinality(v_phones) = 0 THEN
    RAISE EXCEPTION 'tenant_claude_route_save: a new connection needs at least one phone';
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
      AND EXISTS (
        SELECT 1 FROM unnest(r.allowed_phones) AS theirs, unnest(v_phones) AS mine
        WHERE public.tenant_claude_phone(theirs) = public.tenant_claude_phone(mine)
      )
  ) THEN
    RAISE EXCEPTION 'tenant_claude_route_save: this phone and wake word already wake another Claude on this line';
  END IF;

  -- A connection for one line takes over from the same user's any-line one with the same word,
  -- which would otherwise keep answering on the other lines.
  IF p_integration_id IS NOT NULL THEN
    UPDATE public.tenant_claude_routes r
    SET active = false
    FROM public.tenant_claude_links k
    WHERE r.tenant_id = p_tenant_id
      AND k.id = r.link_id
      AND k.tenant_id = p_tenant_id
      AND k.user_id = v_user
      AND k.integration_id IS NULL
      AND lower(r.wake_word) = lower(p_wake_word);
  END IF;

  IF v_route IS NULL THEN
    INSERT INTO public.tenant_claude_routes (tenant_id, link_id, wake_word, label, delivery, allowed_phones, active)
    VALUES (p_tenant_id, v_link, p_wake_word, left(p_wake_word, 32), 'routine_fire', v_phones, true)
    RETURNING id INTO v_route;
  ELSE
    UPDATE public.tenant_claude_routes
    SET wake_word = p_wake_word,
        label = left(p_wake_word, 32),
        allowed_phones = v_phones,
        active = true,
        updated_at = now()
    WHERE id = v_route AND tenant_id = p_tenant_id;
    UPDATE public.tenant_claude_routes
    SET active = false
    WHERE tenant_id = p_tenant_id AND link_id = v_link AND id <> v_route AND active;
  END IF;
  RETURN v_route;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_route_save(uuid, text, text[], uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_route_save(uuid, text, text[], uuid, uuid) TO authenticated;

-- Saves a routine and its WhatsApp route together: a refused route leaves the earlier routine in
-- place. Each of the two checks whose connection the caller may save.
CREATE OR REPLACE FUNCTION public.tenant_claude_connection_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text,
  p_wake_word text,
  p_allowed_phones text[] DEFAULT NULL,
  p_integration_id uuid DEFAULT NULL,
  p_for_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  -- Taken before the link is written, in the order tenant_claude_member_remove takes them.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  PERFORM public.tenant_claude_link_save(p_tenant_id, p_fire_url, p_fire_token, p_integration_id, p_for_user_id);
  RETURN public.tenant_claude_route_save(p_tenant_id, p_wake_word, p_allowed_phones, p_integration_id, p_for_user_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_connection_save(uuid, text, text, text, text[], uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_connection_save(uuid, text, text, text, text[], uuid, uuid) TO authenticated;
