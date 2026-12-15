-- Chat row line fallback (20261207223000_chat_messages_line_fallback_matches_provider):
-- one operator owns a private Green API line and an org-wide Manus line, as
-- David does. Rows without integration_id must take the visibility of the
-- line of their own provider: a teammate reads the Manus rows, not the Green
-- ones. Synthetic data inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_operator uuid := gen_random_uuid();
  v_teammate uuid := gen_random_uuid();
  v_n integer;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-line-fallback-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_operator, v_teammate]) AS u;
  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'QA line fallback', 'qa-line-fallback-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant, v_operator, 'member'), (v_tenant, v_teammate, 'member');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES
    (v_tenant, 'green_api', v_operator, 'private', true),
    (v_tenant, 'manus_wa', v_operator, 'org', true);
  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text, sender_phone)
  VALUES
    (v_tenant, 'green_api', v_operator, 'inbound', 'QA personal line', '972521111111'),
    (v_tenant, 'manus_wa', v_operator, 'inbound', 'QA Carmen line', '972521111112');

  -- ── Teammate ────────────────────────────────────────────────────────────
  PERFORM set_config('request.jwt.claim.sub', v_teammate::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_n FROM public.chat_messages
  WHERE tenant_id = v_tenant AND provider = 'green_api';
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'teammate: reads % rows of the private Green line through the org Manus line, expected 0', v_n;
  END IF;

  SELECT count(*) INTO v_n FROM public.chat_messages
  WHERE tenant_id = v_tenant AND provider = 'manus_wa';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'teammate: reads % rows of the org Manus line, expected 1', v_n;
  END IF;

  BEGIN
    INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text)
    VALUES (v_tenant, 'green_api', v_operator, 'outbound', 'QA write to the private line');
    RAISE EXCEPTION 'teammate: wrote a row on the private Green line through the org Manus line';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text)
  VALUES (v_tenant, 'manus_wa', v_operator, 'outbound', 'QA write to the org line');

  -- ── Operator ────────────────────────────────────────────────────────────
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_operator::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_n FROM public.chat_messages WHERE tenant_id = v_tenant;
  IF v_n <> 3 THEN
    RAISE EXCEPTION 'operator: reads % rows of their own lines, expected 3', v_n;
  END IF;

  RESET ROLE;
END;
$test$;
SELECT 'Chat line fallback: a private line stays private beside an org line of the same owner' AS result;
ROLLBACK;
