-- Reactivated clients get their reports back
-- (20261207100000_reactivated_clients_restore_reports): a report switched off
-- because its client was paused is switched back on when the client returns
-- to active, while a report someone switched off by hand stays off, also when
-- it was switched off by hand during the pause, switched off again, or moved
-- to another client, and nothing comes back while the client is onboarding. anon and authenticated cannot
-- execute the trigger functions. Without the migration the report stays off
-- and the test fails. Synthetic rows, full rollback.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid := gen_random_uuid();
  v_agency uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
  v_analytics uuid := gen_random_uuid();
  v_manual uuid := gen_random_uuid();
  v_paused_by_hand uuid := gen_random_uuid();
  v_rewritten uuid := gen_random_uuid();
  v_moved uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_tag text := left(gen_random_uuid()::text, 8);
BEGIN
  IF to_regprocedure('public.clear_switched_off_with_client()') IS NULL THEN
    RAISE EXCEPTION 'reactivated clients: public.clear_switched_off_with_client() is missing';
  END IF;
  IF has_function_privilege('anon', 'public.clear_switched_off_with_client()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.clear_switched_off_with_client()', 'EXECUTE') THEN
    RAISE EXCEPTION 'reactivated clients: anon or authenticated can execute the clear function';
  END IF;

  -- Fixture: an active client with an Analytics report that is on, a report
  -- someone already switched off by hand, and a report that is on for now.
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA reactivate ' || v_tag, 'qa-reactivate-' || v_tag);
  INSERT INTO public.agencies (id, tenant_id, name) VALUES (v_agency, v_tenant, 'QA agency');
  INSERT INTO public.clients (id, tenant_id, agency_id, name, status) VALUES
    (v_client, v_tenant, v_agency, 'QA reactivated client', 'active'),
    (v_other, v_tenant, v_agency, 'QA other client', 'paused');
  INSERT INTO public.crm_tables (id, tenant_id, client_id, name, slug, integration_type, campaign_active) VALUES
    (v_analytics, v_tenant, v_client, 'QA analytics', 'qa-analytics-' || v_tag, 'google_analytics', true),
    (v_manual, v_tenant, v_client, 'QA manual off', 'qa-manual-' || v_tag, 'facebook_insights', false),
    (v_paused_by_hand, v_tenant, v_client, 'QA off in pause', 'qa-pause-' || v_tag, 'google_ads', true),
    (v_rewritten, v_tenant, v_client, 'QA off again', 'qa-again-' || v_tag, 'google_ads', true),
    (v_moved, v_tenant, v_client, 'QA moved', 'qa-moved-' || v_tag, 'google_analytics', true);

  UPDATE public.clients SET status = 'paused' WHERE id = v_client;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_analytics) THEN
    RAISE EXCEPTION 'reactivated clients: a paused client''s report is still on';
  END IF;

  -- During the pause someone switches a report on and off again by hand.
  UPDATE public.crm_tables SET campaign_active = true WHERE id = v_paused_by_hand;
  UPDATE public.crm_tables SET campaign_active = false WHERE id = v_paused_by_hand;

  -- Someone switches an already-off report off again (Carmen writes the value
  -- as asked), and another report moves to a different client.
  UPDATE public.crm_tables SET campaign_active = false WHERE id = v_rewritten;
  UPDATE public.crm_tables SET client_id = v_other WHERE id = v_moved;

  -- Onboarding is not active yet: nothing comes back.
  UPDATE public.clients SET status = 'onboarding' WHERE id = v_client;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_analytics) THEN
    RAISE EXCEPTION 'reactivated clients: a report came back while the client was onboarding';
  END IF;

  UPDATE public.clients SET status = 'active' WHERE id = v_client;
  UPDATE public.clients SET status = 'active' WHERE id = v_other;

  IF NOT (SELECT campaign_active FROM public.crm_tables WHERE id = v_analytics) THEN
    RAISE EXCEPTION 'reactivated clients: the Analytics report stayed off after the client returned';
  END IF;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_manual) THEN
    RAISE EXCEPTION 'reactivated clients: a report switched off by hand before the pause was switched on';
  END IF;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_paused_by_hand) THEN
    RAISE EXCEPTION 'reactivated clients: a report switched off by hand during the pause was switched on';
  END IF;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_rewritten) THEN
    RAISE EXCEPTION 'reactivated clients: a report switched off again by hand was switched on';
  END IF;
  IF (SELECT campaign_active FROM public.crm_tables WHERE id = v_moved) THEN
    RAISE EXCEPTION 'reactivated clients: a report moved to another client was switched on with that client';
  END IF;
  IF (SELECT switched_off_with_client FROM public.crm_tables WHERE id = v_analytics) THEN
    RAISE EXCEPTION 'reactivated clients: the restored report kept its mark';
  END IF;
END;
$test$;
ROLLBACK;
