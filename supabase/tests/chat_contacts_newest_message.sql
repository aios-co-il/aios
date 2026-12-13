-- Chat contacts newest message (20261213093000_chat_contacts_newest_message_fence,
-- aios#2231): get_chat_contacts answers within a short statement timeout when
-- contacts' last messages are older than a large block of newer messages, and
-- returns each contact's newest message time, its provider and unread count.
-- Synthetic leads and messages inside one transaction that is rolled back.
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

  -- 50 quiet leads whose single message is three years old.
  INSERT INTO public.leads (tenant_id, company_name, contact_name)
  SELECT v_tenant, 'qa_chat_quiet_' || g, 'QA'
  FROM generate_series(1, 50) g;
  INSERT INTO public.chat_messages
    (tenant_id, lead_id, connection_user_id, provider, direction, message_text, created_at)
  SELECT v_tenant, l.id, v_user, 'manychat', 'inbound', 'old', now() - interval '3 years'
  FROM public.leads l
  WHERE l.tenant_id = v_tenant AND l.company_name LIKE 'qa_chat_quiet_%';

  -- 500 busy leads with 400 newer messages each (200k), all read.
  INSERT INTO public.leads (tenant_id, company_name, contact_name)
  SELECT v_tenant, 'qa_chat_busy_' || g, 'QA'
  FROM generate_series(1, 500) g;
  INSERT INTO public.chat_messages
    (tenant_id, lead_id, connection_user_id, provider, direction, message_text, read_at, created_at)
  SELECT v_tenant, l.id, v_user, 'green_api', 'inbound', 'new', now(),
    now() - (g || ' seconds')::interval
  FROM public.leads l
  CROSS JOIN generate_series(1, 400) g
  WHERE l.tenant_id = v_tenant AND l.company_name LIKE 'qa_chat_busy_%';

  SET LOCAL session_replication_role = origin;
  ANALYZE public.chat_messages;
END;
$setup$;

SELECT tenant_id AS qa_tenant, user_id AS qa_user FROM qa_ctx \gset
SELECT set_config('request.jwt.claims',
  json_build_object('sub', :'qa_user'::uuid, 'role', 'authenticated')::text, true) AS qa_claims \gset
SET LOCAL ROLE authenticated;
SET LOCAL statement_timeout = '3s';

CREATE TEMP TABLE qa_contacts ON COMMIT DROP AS
SELECT * FROM public.get_chat_contacts(:'qa_tenant'::uuid, NULL, NULL);

RESET statement_timeout;
RESET ROLE;

DO $check$
DECLARE
  v_quiet int;
  v_busy int;
BEGIN
  SELECT count(*) INTO v_quiet
  FROM qa_contacts
  WHERE name LIKE 'qa_chat_quiet_%'
    AND contact_type = 'lead'
    AND last_message_at < now() - interval '1095 days' + interval '1 day'
    AND active_chat_provider = 'manychat'
    AND unread_count = 1;
  IF v_quiet <> 50 THEN
    RAISE EXCEPTION 'quiet leads: expected 50 rows with their old message, manychat, 1 unread; got %', v_quiet;
  END IF;

  SELECT count(*) INTO v_busy
  FROM qa_contacts
  WHERE name LIKE 'qa_chat_busy_%'
    AND unread_count = 0
    AND active_chat_provider = 'green_api'
    AND last_message_at > now() - interval '1 minute';
  IF v_busy <> 500 THEN
    RAISE EXCEPTION 'busy leads: expected 500 rows with their newest green_api message and 0 unread; got %', v_busy;
  END IF;
END;
$check$;

ROLLBACK;
