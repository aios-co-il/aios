-- Green API echo lookup index (20261209080000_chat_messages_green_api_echo_lookup_index):
-- the merge_green_api_send_echo lookup and the webhooks' duplicate checks find
-- a row by (tenant_id, idMessage) through idx_chat_messages_tenant_provider_msg_id,
-- even when another org holds many rows with the same idMessage. Synthetic
-- rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_other_tenant uuid := gen_random_uuid();
  v_line uuid := gen_random_uuid();
  v_id_message text := 'QA' || replace(gen_random_uuid()::text, '-', '');
  v_query text;
  v_plan text;
  v_line_text text;
  v_send_id text := 'QA' || replace(gen_random_uuid()::text, '-', '');
  v_echo uuid;
  v_count integer;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO auth.users (id, email)
  VALUES (v_line, 'qa-echo-index-' || v_line || '@example.invalid');
  INSERT INTO public.tenants (id, name, slug)
  VALUES
    (v_tenant, 'QA echo index', 'qa-echo-index-' || v_tag),
    (v_other_tenant, 'QA echo index other', 'qa-echo-index-other-' || v_tag);
  -- The other org holds many rows with the same idMessage; this org holds one
  -- among many rows of its own, so neither single-column index is selective.
  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text, raw_provider_data)
  SELECT v_tenant, 'green_api', v_line, 'inbound', 'QA echo index', jsonb_build_object('idMessage', 'QA-' || v_tag || '-' || g)
  FROM generate_series(1, 500) AS g;
  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text, raw_provider_data)
  SELECT v_other_tenant, 'green_api', v_line, 'inbound', 'QA echo index', jsonb_build_object('idMessage', v_id_message)
  FROM generate_series(1, 500);
  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text, raw_provider_data)
  VALUES (v_tenant, 'green_api', v_line, 'inbound', 'QA echo index', jsonb_build_object('idMessage', v_id_message));
  ANALYZE public.chat_messages;
  PERFORM set_config('enable_seqscan', 'off', true);

  -- ── Plans ───────────────────────────────────────────────────────────────
  FOREACH v_query IN ARRAY ARRAY[
    -- merge_green_api_send_echo's lookup
    format(
      'SELECT found_row.* FROM (SELECT m.* FROM public.chat_messages AS m'
        || ' WHERE m.tenant_id = %L AND m.raw_provider_data ->> ''idMessage'' = %L'
        || ' AND m.connection_user_id IS NOT DISTINCT FROM %L::uuid OFFSET 0) AS found_row'
        || ' ORDER BY found_row.created_at, found_row.id LIMIT 1',
      v_tenant, v_id_message, v_line
    ),
    -- the webhooks' PostgREST duplicate check
    format(
      'SELECT m.id FROM public.chat_messages AS m WHERE m.tenant_id = %L'
        || ' AND m.connection_user_id = %L AND m.raw_provider_data ->> ''idMessage'' = %L LIMIT 1',
      v_tenant, v_line, v_id_message
    )
  ] LOOP
    v_plan := '';
    FOR v_line_text IN EXECUTE 'EXPLAIN ' || v_query LOOP
      v_plan := v_plan || v_line_text || E'\n';
    END LOOP;
    IF position('idx_chat_messages_tenant_provider_msg_id' IN v_plan) = 0 THEN
      RAISE EXCEPTION 'idMessage lookup does not use idx_chat_messages_tenant_provider_msg_id: %', E'\n' || v_plan;
    END IF;
  END LOOP;

  -- ── Function body ───────────────────────────────────────────────────────
  IF position('OFFSET 0' IN pg_get_functiondef('public.merge_green_api_send_echo()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'merge_green_api_send_echo lost its fenced idMessage lookup';
  END IF;

  -- ── Trigger: a send then its echo still leave one row ───────────────────
  PERFORM set_config('enable_seqscan', 'on', true);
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

SELECT 'Green API echo lookup uses the (tenant_id, idMessage) index and still merges a send with its echo' AS result;
