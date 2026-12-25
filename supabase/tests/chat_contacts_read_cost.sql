-- Chat contacts read cost (20261225080000_chat_contacts_newest_message_indexes,
-- aios#2514): get_chat_contacts finds each contact's newest message without
-- reading the contact's history, and opens the provider payload of a thread's
-- newest message only. Also checks the name, avatar, unread count and blocking of
-- unlinked threads.
-- Synthetic messages inside one transaction that is rolled back.
BEGIN;

-- The seeded member and tenant; the caller signs in as this member below.
CREATE TEMP TABLE qa_ctx ON COMMIT DROP AS
SELECT tu.tenant_id, tu.user_id
FROM public.tenant_users tu
WHERE NOT COALESCE(public.is_super_admin(tu.user_id), false)
  AND public.get_user_tenant_id(tu.user_id) = tu.tenant_id
ORDER BY tu.tenant_id, tu.user_id
LIMIT 1;

DO $setup$
DECLARE
  v_tenant uuid;
  v_user uuid;
BEGIN
  SELECT tenant_id, user_id INTO v_tenant, v_user FROM qa_ctx;
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Requires a seeded tenant member who is not a super admin';
  END IF;

  -- Bulk rows only: skip the per-row chat_messages triggers while loading.
  SET LOCAL session_replication_role = replica;

  -- 40 leads with 500 messages each, stored in time order; the newest is unread.
  INSERT INTO public.leads (tenant_id, company_name, contact_name)
  SELECT v_tenant, 'qa_chat_cost_' || g, 'QA'
  FROM generate_series(1, 40) g;
  INSERT INTO public.chat_messages
    (tenant_id, lead_id, connection_user_id, provider, direction, message_text, read_at, created_at)
  SELECT v_tenant, l.id, v_user, 'green_api', 'inbound', 'm',
    CASE WHEN g = 1 THEN NULL ELSE now() END,
    now() - make_interval(mins => g)
  FROM generate_series(500, 1, -1) g
  CROSS JOIN public.leads l
  WHERE l.tenant_id = v_tenant AND l.company_name LIKE 'qa_chat_cost_%';

  -- 20 unlinked numbers with 200 messages each and a payload stored out of line.
  -- Two messages are unread; number 1's newest message has no name.
  INSERT INTO public.chat_messages
    (tenant_id, sender_phone, sender_name, connection_user_id, provider, direction,
     message_text, read_at, created_at, raw_provider_data)
  SELECT v_tenant, 'qa_cost_' || p, CASE WHEN g > 1 THEN 'old name' WHEN p = 1 THEN '' ELSE 'newest name' END,
    v_user, 'manychat', 'inbound', 'm',
    CASE WHEN g <= 2 THEN NULL ELSE now() END,
    now() - make_interval(mins => g),
    jsonb_build_object('senderProfileImage', 'avatar_' || g, 'padding', padding.text)
  FROM generate_series(200, 1, -1) g
  CROSS JOIN generate_series(1, 20) p
  CROSS JOIN LATERAL (
    SELECT string_agg(md5(g || '-' || p || '-' || k), '') AS text
    FROM generate_series(1, 200) k
  ) padding;

  -- One of the numbers is blocked by the caller.
  INSERT INTO public.blocked_contacts (tenant_id, connection_user_id, sender_phone)
  VALUES (v_tenant, v_user, 'qa_cost_20');

  SET LOCAL session_replication_role = origin;
  ANALYZE public.chat_messages;
END;
$setup$;

SELECT tenant_id AS qa_tenant, user_id AS qa_user FROM qa_ctx \gset
SELECT set_config('request.jwt.claims',
  json_build_object('sub', :'qa_user'::uuid, 'role', 'authenticated')::text, true) AS qa_claims \gset

-- Pages the RPC reads for the caller's own line; a null provider means all.
CREATE FUNCTION pg_temp.pages_read(p_tenant uuid, p_provider public.chat_provider) RETURNS bigint
  LANGUAGE plpgsql AS $$
DECLARE
  v_plan json;
BEGIN
  EXECUTE format(
    'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM public.get_chat_contacts(%L, NULL, %L)',
    p_tenant, p_provider
  ) INTO v_plan;
  RETURN (v_plan -> 0 -> 'Plan' ->> 'Shared Hit Blocks')::bigint
    + (v_plan -> 0 -> 'Plan' ->> 'Shared Read Blocks')::bigint;
END;
$$;

SET LOCAL ROLE authenticated;

CREATE TEMP TABLE qa_unlinked ON COMMIT DROP AS
SELECT * FROM public.get_chat_contacts(:'qa_tenant'::uuid, NULL, 'manychat')
WHERE sender_phone LIKE 'qa_cost_%';

CREATE TEMP TABLE qa_linked ON COMMIT DROP AS
SELECT * FROM public.get_chat_contacts(:'qa_tenant'::uuid, NULL, 'green_api')
WHERE name LIKE 'qa_chat_cost_%';

CREATE TEMP TABLE qa_pages ON COMMIT DROP AS
SELECT
  pg_temp.pages_read(:'qa_tenant'::uuid, 'green_api') AS linked,
  pg_temp.pages_read(:'qa_tenant'::uuid, 'manychat') AS unlinked,
  pg_temp.pages_read(:'qa_tenant'::uuid, NULL) AS every_provider;

RESET ROLE;

DO $check$
DECLARE
  v_rows int;
  v_linked bigint;
  v_unlinked bigint;
  v_every_provider bigint;
BEGIN
  SELECT count(*) INTO v_rows
  FROM qa_linked
  WHERE unread_count = 1 AND last_message_at = now() - interval '1 minute';
  IF v_rows <> 40 THEN
    RAISE EXCEPTION 'leads: expected 40 rows with 1 unread and the newest time; got %', v_rows;
  END IF;

  SELECT count(*) INTO v_rows
  FROM qa_unlinked
  WHERE contact_type = 'unknown'
    AND name = CASE sender_phone WHEN 'qa_cost_1' THEN sender_phone ELSE 'newest name' END
    AND whatsapp_avatar_url = 'avatar_1'
    AND active_chat_provider = 'manychat'
    AND unread_count = 2
    AND last_message_at = now() - interval '1 minute';
  IF v_rows <> 19 OR (SELECT count(*) FROM qa_unlinked) <> 19 THEN
    RAISE EXCEPTION 'unlinked: expected 19 rows with the newest message''s name (or the number), avatar and 2 unread, none blocked; got %', v_rows;
  END IF;

  SELECT linked, unlinked, every_provider INTO v_linked, v_unlinked, v_every_provider FROM qa_pages;
  RAISE NOTICE 'pages read: linked %, unlinked %, all %', v_linked, v_unlinked, v_every_provider;
  IF v_linked > 1500 THEN
    RAISE EXCEPTION 'leads: read % pages for 40 leads with 20000 messages', v_linked;
  END IF;
  IF v_unlinked > 3500 THEN
    RAISE EXCEPTION 'unlinked: read % pages for 20 numbers with 4000 messages', v_unlinked;
  END IF;
  IF v_every_provider > 5000 THEN
    RAISE EXCEPTION 'all providers: read % pages for 60 contacts with 24000 messages', v_every_provider;
  END IF;
END;
$check$;

ROLLBACK;
