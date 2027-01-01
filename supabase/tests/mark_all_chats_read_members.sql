-- "Mark all as read" (20270101124000_chat_screen_functions_follow_line_access): a member marks their own
-- organization's unread inbound messages and no other organization's. Synthetic data, rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_count integer;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_member, 'qa-mark-read-' || v_member || '@example.invalid');
  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'QA mark read', 'qa-mark-read-' || v_tag), (v_other, 'QA mark read other', 'qa-mark-read-o-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_tenant, v_member, 'member');
  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text)
  VALUES
    (v_tenant, 'manus_wa', 'inbound', 'QA own 1'),
    (v_tenant, 'manus_wa', 'inbound', 'QA own 2'),
    (v_tenant, 'manus_wa', 'outbound', 'QA own sent'),
    (v_other, 'manus_wa', 'inbound', 'QA other');

  PERFORM set_config('request.jwt.claim.sub', v_member::text, true);
  SET LOCAL ROLE authenticated;

  BEGIN
    PERFORM public.mark_all_chats_read(v_other);
    RAISE EXCEPTION 'member: marked the messages of another organization';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  v_count := public.mark_all_chats_read(v_tenant);
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'member: marked % messages of their organization, expected 2', v_count;
  END IF;
  RESET ROLE;

  SELECT count(*) INTO v_count FROM public.chat_messages WHERE tenant_id = v_other AND read_at IS NULL;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'other organization: % unread messages, expected 1', v_count;
  END IF;

  IF has_function_privilege('anon', 'public.mark_all_chats_read(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: a caller who is not signed in can mark messages read';
  END IF;
END;
$test$;
SELECT 'Mark all as read stays inside the caller''s organization' AS result;
ROLLBACK;
