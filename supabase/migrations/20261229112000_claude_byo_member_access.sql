-- AIOS × Claude: the screen shows the phone AIOS already holds for each member of the org, and a
-- switch decides who reaches a saved Claude connection. Until now an admin typed the
-- phones, a connection could be saved with none, and changing them meant pasting the token again.
--
-- Who may do it: a connection's switches belong to its owner, while an admin of the org, or to a
-- super admin. Another admin does not open someone else's Claude, which works with its owner's
-- permissions. For the same reason only the phone of the member whose Claude it is opens: anyone
-- else would be answered with that member's permissions instead of their own. Phones that already
-- reach a connection stay, and close. A phone opens only after an admin set it for that member
-- (tenant_member_phones); the phone shown from elsewhere in the org is a suggestion and opens
-- nothing, so a member who changes their own profile phone changes nobody's access.
--
-- tenant_member_known_phones(...):     the phone the org already holds per member. Internal.
-- tenant_member_phone_list(...):       as in 20261226100000_tenant_member_phones, with that phone,
--                                      where it is from, and whether the member is an owner
--                                      or an admin of the org.
-- tenant_claude_connections(...):      the connections the caller may open and close, with phones.
-- tenant_claude_phone_set(...):        opens or closes one phone on one of them.
-- tenant_member_phone_close():         a phone that is cleared or changed, or whose member left
--                                      the org, closes on the org's connections.
--
-- trg_tenant_claude_routes_updated_at: no longer fires when only the phones change, since the
--                                      in-app chat picks the member's latest saved routine by it.
--
-- Triggers fired: none by the migration (two new ones on tenant_member_phones). No saved
-- connection changes.
-- Rollback: DROP trg_tenant_member_phones_close, trg_tenant_member_phones_change_close,
-- tenant_member_phone_close, tenant_claude_phone_set, tenant_claude_connections and
-- tenant_member_phone_list; restore the last from 20261226100000; DROP tenant_member_known_phones;
-- restore trg_tenant_claude_routes_updated_at from 20261207000000_claude_byo_stage0.

-- The phone the org holds for each member who has none set by an admin: from the staff records of
-- this org, which its managers keep (linked to the member, or with their email), else the one on the member's own profile. A phone two members
-- share, or one set for another member, is nobody's.
CREATE OR REPLACE FUNCTION public.tenant_member_known_phones(p_tenant_id uuid)
RETURNS TABLE (user_id uuid, phone text, source text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  WITH held AS (
    SELECT tu.user_id, public.carmen_normalize_staff_phone(f.phone) AS phone, f.source, f.rank
    FROM public.tenant_users tu
    JOIN public.profiles p ON p.id = tu.user_id
    CROSS JOIN LATERAL (
      SELECT i.phone, 'staff' AS source, 1 AS rank
      FROM public.carmen_whatsapp_identities i
      WHERE i.tenant_id = p_tenant_id AND i.entity_type = 'campaigner'
        AND i.entity_id = p.campaigner_id AND i.status = 'approved'
      UNION ALL
      SELECT c.phone, 'staff', 2
      FROM public.campaigners c
      WHERE c.tenant_id = p_tenant_id
        AND (c.id = p.campaigner_id OR lower(btrim(c.email)) = lower(btrim(p.email)))
      UNION ALL
      SELECT s.phone, 'staff', 3
      FROM public.sales_people s
      WHERE s.tenant_id = p_tenant_id
        AND (s.id = p.sales_person_id OR lower(btrim(s.email)) = lower(btrim(p.email)))
      UNION ALL
      SELECT p.phone, 'profile', 4
    ) f
    WHERE tu.tenant_id = p_tenant_id
  ), valid AS (
    SELECT h.* FROM held h WHERE h.phone ~ '^[1-9][0-9]{8,14}$'
  ), first_held AS (
    SELECT DISTINCT ON (v.user_id) v.user_id, v.phone, v.source
    FROM valid v
    ORDER BY v.user_id, v.rank, v.phone
  )
  SELECT f.user_id, f.phone, f.source
  FROM first_held f
  WHERE NOT EXISTS (
      SELECT 1 FROM valid v WHERE v.phone = f.phone AND v.user_id <> f.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.tenant_member_phones m
      WHERE m.tenant_id = p_tenant_id AND (m.user_id = f.user_id OR m.phone = f.phone)
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.tenant_claude_members c
      WHERE c.tenant_id = p_tenant_id AND c.phone = f.phone AND c.user_id <> f.user_id
    );
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_known_phones(uuid) FROM PUBLIC, anon, authenticated;

-- Every member of the org, owners first: the phone an admin set, else the one the org already
-- holds (known_phone, from 'staff' or 'profile'). Org admins only.
DROP FUNCTION IF EXISTS public.tenant_member_phone_list(uuid);
CREATE FUNCTION public.tenant_member_phone_list(p_tenant_id uuid)
RETURNS TABLE (
  user_id uuid, full_name text, email text, phone text,
  known_phone text, known_source text, is_owner boolean, is_admin boolean
)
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
  SELECT tu.user_id, p.full_name::text, p.email::text, m.phone, k.phone, k.source,
    COALESCE(tu.role = 'owner', false),
    COALESCE(public.tenant_claude_user_is_admin(p_tenant_id, tu.user_id), false)
  FROM public.tenant_users tu
  LEFT JOIN public.profiles p ON p.id = tu.user_id
  LEFT JOIN public.tenant_member_phones m ON m.tenant_id = tu.tenant_id AND m.user_id = tu.user_id
  LEFT JOIN public.tenant_member_known_phones(p_tenant_id) k ON k.user_id = tu.user_id
  WHERE tu.tenant_id = p_tenant_id
  ORDER BY COALESCE(tu.role = 'owner', false) DESC, p.full_name, p.email;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_phone_list(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_member_phone_list(uuid) TO authenticated;

-- The saved connections whose phones the caller may change, also one that was switched off when
-- another took over (active is false), whose routine a new save still replaces: their own as an
-- admin of the org, or any for a super admin. A connection of a member on the admin's list is left out: it takes only
-- the phone set in tenant_claude_members. Never returns the URL, the token or their Vault names.
DROP FUNCTION IF EXISTS public.tenant_claude_connections(uuid);
CREATE FUNCTION public.tenant_claude_connections(p_tenant_id uuid)
RETURNS TABLE (
  link_id uuid, user_id uuid, integration_id uuid, wake_word text, allowed_phones text[],
  active boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT l.id, l.user_id, l.integration_id, r.wake_word, r.allowed_phones, r.active
  FROM public.tenant_claude_links l
  -- The route a save of this link writes to.
  CROSS JOIN LATERAL (
    SELECT c.* FROM public.tenant_claude_routes c
    WHERE c.tenant_id = l.tenant_id AND c.link_id = l.id AND c.delivery = 'routine_fire'
    ORDER BY c.active DESC, c.updated_at DESC, c.id
    LIMIT 1
  ) r
  JOIN public.tenant_users tu ON tu.tenant_id = l.tenant_id AND tu.user_id = l.user_id
  WHERE l.tenant_id = p_tenant_id
    AND (
      (l.user_id = auth.uid() AND public.tenant_claude_user_is_admin(p_tenant_id, l.user_id))
      OR (public.is_super_admin(auth.uid()) AND (
        public.tenant_claude_user_is_admin(p_tenant_id, l.user_id)
        -- Someone who is no longer an admin: their connection can still be closed.
        OR NOT EXISTS (
          SELECT 1 FROM public.tenant_claude_members m
          WHERE m.tenant_id = p_tenant_id AND m.user_id = l.user_id
        )
      ))
    )
    AND l.status <> 'disabled'
  ORDER BY l.created_at;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_connections(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_connections(uuid) TO authenticated;

-- Opens or closes one phone on one of the caller's tenant_claude_connections. Only the phone an
-- admin set for the member whose Claude it is opens; any phone closes. The other phones stay as they are.
CREATE OR REPLACE FUNCTION public.tenant_claude_phone_set(
  p_tenant_id uuid,
  p_link_id uuid,
  p_phone text,
  p_allowed boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone text := public.tenant_claude_phone(public.carmen_normalize_staff_phone(p_phone));
  v_connection record;
  v_phones text[];
BEGIN
  IF v_phone IS NULL OR v_phone !~ '^[0-9]{9,15}$' OR p_allowed IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_phone_set: the phone is not valid';
  END IF;
  -- The lock every save of a route takes, so the phones read here are the last saved.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  SELECT * INTO v_connection FROM public.tenant_claude_connections(p_tenant_id) c
  WHERE c.link_id = p_link_id AND c.active;
  IF v_connection.link_id IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_phone_set: you cannot change who reaches this Claude';
  END IF;

  SELECT COALESCE(array_agg(a ORDER BY n), '{}') INTO v_phones
  FROM unnest(v_connection.allowed_phones) WITH ORDINALITY AS t(a, n)
  WHERE public.tenant_claude_phone(a) <> v_phone;

  IF p_allowed THEN
    -- A phone that is already open stays open.
    IF cardinality(v_phones) = COALESCE(cardinality(v_connection.allowed_phones), 0) AND NOT EXISTS (
      SELECT 1 FROM public.tenant_member_phones m
      WHERE m.tenant_id = p_tenant_id AND m.user_id = v_connection.user_id
        AND public.tenant_claude_phone(m.phone) = v_phone
    ) THEN
      RAISE EXCEPTION 'tenant_claude_phone_set: only the phone an admin set for the member whose Claude it is can be opened';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.tenant_claude_routes r
      JOIN public.tenant_claude_links k ON k.id = r.link_id AND k.tenant_id = r.tenant_id
      WHERE r.tenant_id = p_tenant_id
        AND r.active
        AND r.link_id <> p_link_id
        AND lower(r.wake_word) = lower(v_connection.wake_word)
        AND k.integration_id IS NOT DISTINCT FROM v_connection.integration_id
        AND EXISTS (
          SELECT 1 FROM unnest(r.allowed_phones) AS a
          WHERE public.tenant_claude_phone(a) = v_phone
        )
    ) THEN
      RAISE EXCEPTION 'tenant_claude_phone_set: this phone and wake word already wake another Claude on this line';
    END IF;
    v_phones := v_phones || v_phone;
  END IF;

  -- Nothing to change writes nothing: updated_at decides which connection the in-app chat uses.
  UPDATE public.tenant_claude_routes
  SET allowed_phones = v_phones
  WHERE tenant_id = p_tenant_id AND link_id = p_link_id AND active
    AND allowed_phones IS DISTINCT FROM v_phones;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_phone_set(uuid, uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_phone_set(uuid, uuid, text, boolean) TO authenticated;

-- A phone that is no longer a member's stops reaching the org's connections. The one phone of a
-- member's own connection (tenant_claude_members) stays: that list has its own remove. It decides
-- nothing for someone who became an admin, so their connection closes like any admin's.
CREATE OR REPLACE FUNCTION public.tenant_member_phone_close()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone text := public.tenant_claude_phone(OLD.phone);
BEGIN
  -- The same phone written another way is still the member's.
  IF TG_OP = 'UPDATE' AND public.tenant_claude_phone(NEW.phone) = v_phone THEN
    RETURN NULL;
  END IF;
  -- The lock of every change to a route: an access change under way finishes first, and one that
  -- starts later no longer finds the phone.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || OLD.tenant_id::text, 0));
  UPDATE public.tenant_claude_routes r
  SET allowed_phones = ARRAY(
    SELECT a FROM unnest(r.allowed_phones) WITH ORDINALITY AS t(a, n)
    WHERE public.tenant_claude_phone(a) <> v_phone ORDER BY n
  )
  WHERE r.tenant_id = OLD.tenant_id
    AND EXISTS (
      SELECT 1 FROM unnest(r.allowed_phones) AS a
      WHERE public.tenant_claude_phone(a) = v_phone
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.tenant_claude_links l
      JOIN public.tenant_claude_members c ON c.tenant_id = l.tenant_id AND c.user_id = l.user_id
      WHERE l.id = r.link_id AND l.tenant_id = r.tenant_id AND public.tenant_claude_phone(c.phone) = v_phone
        AND NOT COALESCE(public.tenant_claude_user_is_admin(l.tenant_id, l.user_id), false)
    );
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_member_phone_close() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_tenant_member_phones_close ON public.tenant_member_phones;
CREATE TRIGGER trg_tenant_member_phones_close
  AFTER DELETE ON public.tenant_member_phones
  FOR EACH ROW EXECUTE FUNCTION public.tenant_member_phone_close();
DROP TRIGGER IF EXISTS trg_tenant_member_phones_change_close ON public.tenant_member_phones;
CREATE TRIGGER trg_tenant_member_phones_change_close
  AFTER UPDATE OF phone ON public.tenant_member_phones
  FOR EACH ROW WHEN (OLD.phone IS DISTINCT FROM NEW.phone)
  EXECUTE FUNCTION public.tenant_member_phone_close();

DROP TRIGGER IF EXISTS trg_tenant_claude_routes_updated_at ON public.tenant_claude_routes;
CREATE TRIGGER trg_tenant_claude_routes_updated_at
  BEFORE UPDATE ON public.tenant_claude_routes
  FOR EACH ROW WHEN (OLD.allowed_phones IS NOT DISTINCT FROM NEW.allowed_phones)
  EXECUTE FUNCTION public.update_updated_at_column();
