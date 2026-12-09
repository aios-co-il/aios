-- claude_send_as (20261209110000_claude_send_as): the approved list, the
-- duplicate window, the hourly limit, recipient normalization and grants.
-- The checks run before the RPC reads Vault or calls out, so nothing is sent.
-- Synthetic data inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_user uuid := gen_random_uuid();
  v_line uuid;
  v_result jsonb;
  v_log uuid := gen_random_uuid();
  v_refused boolean;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO auth.users (id, email) VALUES (v_user, 'qa-send-as-' || v_user || '@example.invalid');
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA send as', 'qa-send-as-' || v_tag);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES (v_tenant, 'manus_wa', v_user, 'private', true) RETURNING id INTO v_line;
  INSERT INTO public.claude_send_as_lines (sender_key, tenant_id, integration_id, sender_user_id, hourly_limit)
  VALUES ('qa_' || left(v_tag, 20), v_tenant, v_line, v_user, 3);
  INSERT INTO public.claude_send_as_recipients (tenant_id, sender_key, chat_id, label)
  VALUES (v_tenant, 'qa_' || left(v_tag, 20), '972501234567', 'QA teammate');

  -- ── Normalization ───────────────────────────────────────────────────────
  IF public.claude_send_as_chat_id('050-123-4567') <> '972501234567'
    OR public.claude_send_as_chat_id('+972 50 123 4567') <> '972501234567'
    OR public.claude_send_as_chat_id(' 1203630000-1@G.US ') <> '1203630000-1@g.us' THEN
    RAISE EXCEPTION 'normalization: phones and groups must match the approved list form';
  END IF;

  -- ── A recipient off the list is refused ─────────────────────────────────
  v_refused := false;
  BEGIN
    PERFORM public.claude_send_as('qa_' || left(v_tag, 20), '0529999999', 'QA');
  EXCEPTION WHEN raise_exception THEN
    v_refused := SQLERRM LIKE '%not on the approved recipients%';
  END;
  IF NOT v_refused THEN
    RAISE EXCEPTION 'list: a recipient off the approved list must be refused';
  END IF;

  -- ── The same text to the same chat within 10 minutes is not sent again ──
  INSERT INTO public.claude_send_as_log (id, tenant_id, sender_key, integration_id, chat_id, content, content_hash, status)
  VALUES (v_log, v_tenant, 'qa_' || left(v_tag, 20), v_line, '972501234567', 'QA hello',
          md5('QA hello' || E'\x1f'), 'sent');
  v_result := public.claude_send_as('qa_' || left(v_tag, 20), '050-123-4567', 'QA hello');
  IF v_result ->> 'status' <> 'duplicate' OR (v_result ->> 'log_id')::uuid <> v_log THEN
    RAISE EXCEPTION 'duplicate: expected the earlier send back, got %', v_result;
  END IF;

  -- ── The hourly limit ────────────────────────────────────────────────────
  INSERT INTO public.claude_send_as_log (tenant_id, sender_key, integration_id, chat_id, content, content_hash, status)
  SELECT v_tenant, 'qa_' || left(v_tag, 20), v_line, '972501234567', 'QA ' || n, md5('QA ' || n), 'sent'
  FROM generate_series(1, 2) AS n;
  v_refused := false;
  BEGIN
    PERFORM public.claude_send_as('qa_' || left(v_tag, 20), '972501234567', 'QA over the limit');
  EXCEPTION WHEN raise_exception THEN
    v_refused := SQLERRM LIKE '%limit 3%';
  END;
  IF NOT v_refused THEN
    RAISE EXCEPTION 'rate: the fourth send in an hour must be refused at a limit of 3';
  END IF;

  -- ── Grants ──────────────────────────────────────────────────────────────
  IF has_function_privilege('anon', 'public.claude_send_as_david(text,text,text[],text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_send_as_david(text,text,text[],text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_send_as(text,text,text,text[],text)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'public.claude_send_as_recipients', 'SELECT')
    OR has_table_privilege('authenticated', 'public.claude_send_as_log', 'SELECT')
    OR NOT has_function_privilege('service_role', 'public.claude_send_as_david(text,text,text[],text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: only service_role may send or read the list and log';
  END IF;
END;
$test$;
SELECT 'Claude send as: approved list, duplicates, hourly limit and grants passed' AS result;
ROLLBACK;
