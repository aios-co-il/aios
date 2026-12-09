-- Green API echo lookup index (20261209080000_chat_messages_green_api_echo_lookup_index):
-- the merge_green_api_send_echo lookup and the webhooks' duplicate checks find
-- a row by (tenant_id, idMessage) through idx_chat_messages_tenant_provider_msg_id,
-- and the fenced lookup still merges a send with its echo. Synthetic rows
-- inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_line uuid := gen_random_uuid();
  v_indexdef text;
  v_send_id text := 'QA' || replace(gen_random_uuid()::text, '-', '');
  v_echo uuid;
  v_count integer;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO auth.users (id, email)
  VALUES (v_line, 'qa-echo-index-' || v_line || '@example.invalid');
  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'QA echo index', 'qa-echo-index-' || v_tag);

  -- ── Index ───────────────────────────────────────────────────────────────
  -- Checked by definition: a plan check on a few hundred test rows depends on
  -- the statistics of the CI database and picks other indexes at random.
  SELECT pg_get_indexdef(i.indexrelid) INTO v_indexdef
  FROM pg_index AS i
  WHERE i.indexrelid = to_regclass('public.idx_chat_messages_tenant_provider_msg_id');
  IF v_indexdef IS NULL
    OR v_indexdef NOT LIKE '%(tenant_id, ((raw_provider_data ->> ''idMessage''::text)))%'
    OR v_indexdef NOT LIKE '%WHERE ((raw_provider_data ->> ''idMessage''::text) IS NOT NULL)%' THEN
    RAISE EXCEPTION 'chat_messages has no (tenant_id, idMessage) index: %', coalesce(v_indexdef, 'missing');
  END IF;

  -- ── Function body ───────────────────────────────────────────────────────
  -- The fence itself, not the comment above it: OFFSET 0 closing the subquery.
  IF pg_get_functiondef('public.merge_green_api_send_echo()'::regprocedure) !~ 'OFFSET 0\s*\)\s*AS found_row' THEN
    RAISE EXCEPTION 'merge_green_api_send_echo lost its fenced idMessage lookup';
  END IF;

  -- ── Trigger: a send then its echo still leave one row ───────────────────
  INSERT INTO public.chat_messages (tenant_id, direction, message_text, connection_user_id, provider, send_kind, raw_provider_data)
  VALUES (v_tenant, 'outbound', 'QA echo index send', v_line, 'green_api', 'automation',
    jsonb_build_object('idMessage', v_send_id, 'automation', true));
  INSERT INTO public.chat_messages (tenant_id, direction, message_text, connection_user_id, provider, raw_provider_data)
  VALUES (v_tenant, 'outbound', 'QA echo index send', v_line, 'green_api',
    jsonb_build_object('typeWebhook', 'outgoingAPIMessageReceived', 'idMessage', v_send_id))
  RETURNING id INTO v_echo;
  SELECT count(*) INTO v_count
  FROM public.chat_messages AS m
  WHERE m.tenant_id = v_tenant AND m.raw_provider_data ->> 'idMessage' = v_send_id;
  IF v_echo IS NOT NULL OR v_count <> 1 THEN
    RAISE EXCEPTION 'Send then echo left % rows (echo row %)', v_count, v_echo;
  END IF;
END;
$test$;
ROLLBACK;

SELECT 'Green API echo lookup has its (tenant_id, idMessage) index and still merges a send with its echo' AS result;
