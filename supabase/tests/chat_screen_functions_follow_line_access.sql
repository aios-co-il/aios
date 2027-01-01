-- Chat screen functions (20270101153000_chat_screen_functions_follow_line_access): one operator
-- owns a private Green API line, an org-wide gateway line and an org-wide reports connection. A
-- colleague gets the gateway line's contacts and links its chats, and nothing of the private line.
-- Synthetic data, rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_operator uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_private uuid;
  v_channel uuid;
  v_names text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-chat-screen-' || u || '@example.invalid' FROM unnest(ARRAY[v_operator, v_member]) AS u;
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA chat screen', 'qa-chat-screen-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant, v_operator, 'member'), (v_tenant, v_member, 'member');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES (v_tenant, 'green_api', v_operator, 'private', true) RETURNING id INTO v_private;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES
    (v_tenant, 'manus_wa', v_operator, 'org', true),
    (v_tenant, 'google_analytics', v_operator, 'org', true);
  INSERT INTO public.team_channels (tenant_id, name, created_by) VALUES (v_tenant, 'QA chat screen', v_operator) RETURNING id INTO v_channel;
  INSERT INTO public.chat_messages (tenant_id, provider, connection_user_id, direction, message_text, sender_phone, sender_name)
  VALUES
    (v_tenant, 'green_api', v_operator, 'inbound', 'QA', '972521111111', 'Private contact'),
    (v_tenant, 'manus_wa', v_operator, 'inbound', 'QA', '972521111112', 'Org contact');

  PERFORM set_config('request.jwt.claim.sub', v_member::text, true);
  SET LOCAL ROLE authenticated;

  SELECT string_agg(name, ',') INTO v_names FROM public.get_chat_contacts(v_tenant, ARRAY[v_operator], 'green_api');
  IF v_names IS NOT NULL THEN
    RAISE EXCEPTION 'member: lists [%] of a private line', v_names;
  END IF;

  SELECT string_agg(name, ',') INTO v_names FROM public.get_chat_contacts(v_tenant, ARRAY[v_operator], NULL);
  IF v_names IS NOT NULL THEN
    RAISE EXCEPTION 'member, no provider: lists [%] of an owner with a private line', v_names;
  END IF;

  SELECT string_agg(name, ',') INTO v_names FROM public.get_chat_contacts(v_tenant, ARRAY[v_operator], 'manus_wa');
  IF v_names IS DISTINCT FROM 'Org contact' THEN
    RAISE EXCEPTION 'member: lists [%] of the org line, expected [Org contact]', v_names;
  END IF;

  IF public.user_can_link_whatsapp_chat(v_channel, v_tenant, NULL, '972521111111@c.us') THEN
    RAISE EXCEPTION 'member: links a chat of a private line';
  END IF;
  IF NOT public.user_can_link_whatsapp_chat(v_channel, v_tenant, NULL, '972521111112@c.us') THEN
    RAISE EXCEPTION 'member: cannot link a chat of the org line';
  END IF;
  RESET ROLE;

  -- Once the private line is shared with the colleague by name, both lines open.
  INSERT INTO public.integration_user_permissions (integration_id, user_id, granted_by)
  VALUES (v_private, v_member, v_operator);
  SET LOCAL ROLE authenticated;
  SELECT string_agg(name, ',' ORDER BY name) INTO v_names
  FROM public.get_chat_contacts(v_tenant, ARRAY[v_operator], NULL);
  IF v_names IS DISTINCT FROM 'Org contact,Private contact' THEN
    RAISE EXCEPTION 'permitted member: lists [%], expected both lines', v_names;
  END IF;
  RESET ROLE;
END;
$test$;
SELECT 'Chat screen functions follow the access of each line' AS result;
ROLLBACK;
