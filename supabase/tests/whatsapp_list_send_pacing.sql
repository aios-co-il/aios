-- Paced list sends (20261229080000_whatsapp_list_send_pacing): line slots, the
-- claim, the daily cap and the no-second-send rule, on synthetic rows inside
-- one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid;
  v_line uuid;
  v_list uuid;
  v_again uuid;
  v_wait integer;
  v_before timestamptz;
  v_after timestamptz;
  v_gap numeric;
  v_gaps numeric[] := '{}';
  r public.broadcast_recipients;
  v_phones text[];
BEGIN
  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'Requires a tenant'; END IF;
  -- One row per org and type without a user, so use a type of our own.
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_tenant, 'qa_line_' || gen_random_uuid(), true)
  RETURNING id INTO v_line;

  -- Slots: the first is free, the next waits a random 5 to 20 seconds.
  IF public.reserve_line_send_slot(v_line, 5, 20, 1000) <> 0 THEN
    RAISE EXCEPTION 'slot: an idle line must be free at once';
  END IF;
  SELECT next_send_at INTO v_before FROM public.whatsapp_line_pacing WHERE integration_id = v_line;
  IF public.reserve_line_send_slot(v_line, 5, 20, 1000) IS NOT NULL THEN
    RAISE EXCEPTION 'slot: a wait past the limit must be refused';
  END IF;
  SELECT next_send_at INTO v_after FROM public.whatsapp_line_pacing WHERE integration_id = v_line;
  IF v_after <> v_before THEN
    RAISE EXCEPTION 'slot: a refused wait must reserve nothing';
  END IF;
  FOR i IN 1..20 LOOP
    SELECT next_send_at INTO v_before FROM public.whatsapp_line_pacing WHERE integration_id = v_line;
    v_wait := public.reserve_line_send_slot(v_line, 5, 20, 3600000);
    SELECT next_send_at INTO v_after FROM public.whatsapp_line_pacing WHERE integration_id = v_line;
    v_gap := extract(epoch FROM v_after - v_before);
    IF v_gap < 5 OR v_gap > 20 THEN
      RAISE EXCEPTION 'slot: gap % is outside 5 to 20 seconds', v_gap;
    END IF;
    v_gaps := v_gaps || round(v_gap, 1);
  END LOOP;
  IF v_wait < 60000 THEN
    RAISE EXCEPTION 'slot: twenty reserved sends must add up, waited only % ms', v_wait;
  END IF;
  IF (SELECT count(DISTINCT g) FROM unnest(v_gaps) g) < 5 THEN
    RAISE EXCEPTION 'slot: gaps are not varied: %', v_gaps;
  END IF;

  -- Two senders on one line: the second one's longer minimum holds too.
  DELETE FROM public.whatsapp_line_pacing WHERE integration_id = v_line;
  PERFORM public.reserve_line_send_slot(v_line, 1, 1, 1000);
  v_wait := public.reserve_line_send_slot(v_line, 20, 30, 60000);
  IF v_wait IS NULL OR v_wait < 19000 OR v_wait > 20000 THEN
    RAISE EXCEPTION 'slot: a sender''s own minimum must hold after a shorter gap, waited % ms', v_wait;
  END IF;

  -- A list of three on a line that may send two a day.
  INSERT INTO public.broadcasts
    (tenant_id, name, channel, provider, integration_id, body_text, status, started_at, line_daily_cap)
  VALUES (v_tenant, 'QA ROLLBACK list', 'whatsapp', 'manus_wa', v_line, 'qa text', 'sending',
    now() - interval '3 days', 2)
  RETURNING id INTO v_list;
  INSERT INTO public.broadcast_recipients (broadcast_id, tenant_id, entity_type, phone, status)
  VALUES (v_list, v_tenant, 'manual', '972500000001', 'pending'),
    (v_list, v_tenant, 'manual', '972500000002', 'pending'),
    (v_list, v_tenant, 'manual', '972500000003', 'pending');

  SELECT * INTO r FROM public.claim_broadcast_recipient(v_list);
  IF r.phone IS NULL OR r.attempts <> 1 THEN
    RAISE EXCEPTION 'claim: first recipient not claimed (%)', r;
  END IF;
  UPDATE public.broadcast_recipients SET status = 'sent', sent_at = now() WHERE id = r.id;
  v_phones := ARRAY[r.phone];
  SELECT * INTO r FROM public.claim_broadcast_recipient(v_list);
  IF r.phone IS NULL OR r.phone = ANY (v_phones) THEN
    RAISE EXCEPTION 'claim: second claim must be another recipient (%)', r;
  END IF;
  -- One sent and one on its way reach the cap of two.
  IF EXISTS (SELECT 1 FROM public.claim_broadcast_recipient(v_list)) THEN
    RAISE EXCEPTION 'cap: a third message left a line capped at two';
  END IF;
  IF EXISTS (SELECT 1 FROM public.broadcast_dispatch_candidates(100000) c WHERE c.id = v_list) THEN
    RAISE EXCEPTION 'cap: a capped list is still a dispatch candidate';
  END IF;
  UPDATE public.broadcast_recipients SET sent_at = now() - interval '2 days'
  WHERE broadcast_id = v_list AND status = 'sent';
  IF NOT EXISTS (SELECT 1 FROM public.broadcast_dispatch_candidates(100000) c WHERE c.id = v_list) THEN
    RAISE EXCEPTION 'cap: the list must go on the next day';
  END IF;

  -- The same text again: only the third phone never got it.
  INSERT INTO public.broadcasts
    (tenant_id, name, channel, provider, integration_id, body_text, status, started_at, line_daily_cap)
  VALUES (v_tenant, 'QA ROLLBACK again', 'whatsapp', 'manus_wa', v_line, 'qa text', 'sending', now(), 100)
  RETURNING id INTO v_again;
  INSERT INTO public.broadcast_recipients (broadcast_id, tenant_id, entity_type, phone, status)
  SELECT v_again, v_tenant, 'manual', phone, 'pending'
  FROM public.broadcast_recipients WHERE broadcast_id = v_list;
  IF (SELECT count(*) FROM public.line_text_recipients(v_tenant, v_line, 'qa text', false)) <> 2
    OR (SELECT count(*) FROM public.line_text_recipients(v_tenant, v_line, 'qa text', true)) <> 3 THEN
    RAISE EXCEPTION 'repeat: wrong phones counted as having the text';
  END IF;
  SELECT * INTO r FROM public.claim_broadcast_recipient(v_again);
  IF r.phone IS DISTINCT FROM (
    SELECT phone FROM public.broadcast_recipients WHERE broadcast_id = v_list AND attempts = 0
  ) THEN
    RAISE EXCEPTION 'repeat: % got the same text twice', r.phone;
  END IF;

  -- An agent's single send of the text counts too, in its own org only.
  INSERT INTO public.agent_approval_queue
    (tenant_id, action_type, title, tool_name, tool_input, status, expires_at)
  VALUES (v_tenant, 'agent_direct_send', 'QA ROLLBACK', 'send_whatsapp_via_gateway',
    '{"phone": "050-0000009", "message": "qa text"}', 'executed', now());
  IF NOT EXISTS (
    SELECT 1 FROM public.line_text_recipients(v_tenant, v_line, 'qa text', false) g
    WHERE g.phone = '050-0000009'
  ) THEN
    RAISE EXCEPTION 'repeat: a single send is not counted';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.line_text_recipients(gen_random_uuid(), v_line, 'qa text', true)
  ) THEN
    RAISE EXCEPTION 'repeat: another org sees the phones';
  END IF;

  -- A run that died mid-send: its person is closed as unknown, never resent.
  UPDATE public.broadcasts SET line_daily_cap = 100 WHERE id = v_list;
  SET LOCAL session_replication_role = replica; -- keep the old updated_at
  UPDATE public.broadcast_recipients SET updated_at = now() - interval '11 minutes'
  WHERE broadcast_id = v_list AND status = 'pending' AND attempts = 1;
  SET LOCAL session_replication_role = origin;
  SELECT * INTO r FROM public.claim_broadcast_recipient(v_list);
  IF (SELECT count(*) FROM public.broadcast_recipients
      WHERE broadcast_id = v_list AND status = 'failed' AND error = 'send_outcome_unknown') <> 1
    OR r.error IS NOT NULL THEN
    RAISE EXCEPTION 'claim: a dead run''s person was not closed as unknown';
  END IF;

  -- A stopped broadcast hands out nobody.
  UPDATE public.broadcasts SET status = 'canceled' WHERE id = v_list;
  IF EXISTS (SELECT 1 FROM public.claim_broadcast_recipient(v_list)) THEN
    RAISE EXCEPTION 'claim: a canceled broadcast still sends';
  END IF;

  -- Only the service role may pace, claim or read phones.
  IF has_function_privilege('authenticated', 'public.claim_broadcast_recipient(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.line_text_recipients(uuid, uuid, text, boolean, uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.reserve_line_send_slot(uuid, numeric, numeric, integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.broadcast_line_sent_today(uuid)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'public.whatsapp_line_pacing', 'SELECT') THEN
    RAISE EXCEPTION 'grants: a browser role can use the send pacing';
  END IF;

  RAISE NOTICE 'whatsapp_list_send_pacing: all checks passed';
END;
$test$;
ROLLBACK;
