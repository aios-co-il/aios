-- Client group events (20261222210000_client_group_events): one event per
-- source message, only for a client the org may write; closing links the card
-- entry of the same client; members read their org's events, nobody signed in
-- writes, and both functions are service only. Synthetic data; rolled back.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_tenant uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_agency uuid := gen_random_uuid();
  v_other_agency uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
  v_client2 uuid := gen_random_uuid();
  v_other_client uuid := gen_random_uuid();
  v_event uuid;
  v_event2 uuid;
  v_again uuid;
  v_inserted boolean;
  v_entry uuid;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-group-events-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_stranger]) AS u;
  INSERT INTO public.profiles (id, email)
  SELECT u, 'qa-group-events-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_stranger]) AS u
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.tenants (id, name, slug) VALUES
    (v_tenant, 'QA events', 'qa-ge-' || v_tag),
    (v_other, 'QA events other', 'qa-ge-o-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'), (v_other, v_stranger, 'owner');
  INSERT INTO public.user_roles (tenant_id, user_id, role) VALUES
    (v_tenant, v_owner, 'owner'), (v_other, v_stranger, 'owner')
  ON CONFLICT DO NOTHING;
  INSERT INTO public.agencies (id, tenant_id, name) VALUES
    (v_agency, v_tenant, 'QA'), (v_other_agency, v_other, 'QA');
  INSERT INTO public.clients (id, tenant_id, agency_id, name, status) VALUES
    (v_client, v_tenant, v_agency, 'QA client', 'active'),
    (v_client2, v_tenant, v_agency, 'QA client 2', 'active'),
    (v_other_client, v_other, v_other_agency, 'QA other', 'active');

  -- The same message is stored once.
  SELECT r.event_id, r.inserted INTO v_event, v_inserted
  FROM public.record_client_group_event(v_tenant, v_client, now(), 'decision', ' QA stop ads ', 'msg-1') AS r;
  IF v_event IS NULL OR NOT v_inserted THEN
    RAISE EXCEPTION 'the event must be stored';
  END IF;
  SELECT r.event_id, r.inserted INTO v_again, v_inserted
  FROM public.record_client_group_event(v_tenant, v_client, now(), 'decision', 'QA again', 'msg-1') AS r;
  IF v_again IS DISTINCT FROM v_event OR v_inserted THEN
    RAISE EXCEPTION 'the same message must return the stored event';
  END IF;
  SELECT r.event_id INTO v_event2
  FROM public.record_client_group_event(v_tenant, v_client2, now(), 'meeting', 'QA met', 'msg-2') AS r;

  -- Another org's client is refused.
  BEGIN
    PERFORM public.record_client_group_event(v_tenant, v_other_client, now(), 'meeting', 'QA', 'msg-3');
    RAISE EXCEPTION 'another org''s client must be refused';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- in_card needs an entry, and closes only events of the entry's client.
  BEGIN
    PERFORM public.close_client_group_events(v_tenant, ARRAY[v_event], 'in_card');
    RAISE EXCEPTION 'in_card without an entry must be refused';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;
  SELECT r.entry_id INTO v_entry
  FROM public.record_client_card_entry(
    v_tenant, v_client, 'QA stop ads', 'weekly_update', 'automation', 'qa-' || v_tag) AS r;
  IF public.close_client_group_events(v_other, ARRAY[v_event], 'dropped') <> 0 THEN
    RAISE EXCEPTION 'another org must not close the event';
  END IF;
  IF public.close_client_group_events(v_tenant, ARRAY[v_event, v_event2], 'in_card', v_entry) <> 1 THEN
    RAISE EXCEPTION 'only the event of the entry''s client closes';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.client_group_events
                 WHERE id = v_event AND status = 'in_card' AND card_entry_id = v_entry) THEN
    RAISE EXCEPTION 'the closed event must point to its card entry';
  END IF;
  IF public.close_client_group_events(v_tenant, ARRAY[v_event], 'dropped') <> 0 THEN
    RAISE EXCEPTION 'a closed event stays closed';
  END IF;

  -- A member reads the org's events and cannot write; a stranger reads none.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.client_group_events WHERE tenant_id = v_tenant;
  IF v_rows <> 2 THEN RAISE EXCEPTION 'the owner must read both events, got %', v_rows; END IF;
  BEGIN
    UPDATE public.client_group_events SET summary = 'QA hacked' WHERE id = v_event;
    RAISE EXCEPTION 'a member must not write events';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RESET ROLE;
  PERFORM pg_temp.qa_sign_in(v_stranger);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.client_group_events WHERE tenant_id = v_tenant;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'another org must read no events, got %', v_rows; END IF;
  RESET ROLE;

  IF has_table_privilege('anon', 'public.client_group_events', 'SELECT')
     OR has_function_privilege('authenticated', 'public.record_client_group_event(uuid, uuid, timestamptz, text, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.close_client_group_events(uuid, uuid[], text, uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.record_client_group_event(uuid, uuid, timestamptz, text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: events are read by members and written by the service role only';
  END IF;

  RAISE NOTICE 'client_group_events: all checks passed';
END;
$test$;
ROLLBACK;
