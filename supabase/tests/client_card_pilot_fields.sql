-- Client card pilot fields: meeting day range and the responsible campaigner guard. Every write rolls back.
BEGIN;
CREATE TEMP TABLE client_card_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  v_tenant uuid; v_agency uuid; v_client uuid; v_on_team uuid; v_other uuid; v_message text;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK client card', 'qa-client-card-' || gen_random_uuid()) RETURNING id INTO v_tenant;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK agency', v_tenant) RETURNING id INTO v_agency;
  INSERT INTO public.clients (tenant_id, agency_id, name) VALUES (v_tenant, v_agency, 'QA client card') RETURNING id INTO v_client;
  INSERT INTO public.campaigners (tenant_id, full_name) VALUES (v_tenant, 'QA on team') RETURNING id INTO v_on_team;
  INSERT INTO public.campaigners (tenant_id, full_name) VALUES (v_tenant, 'QA not on team') RETURNING id INTO v_other;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client, v_on_team);

  BEGIN
    UPDATE public.clients SET meeting_weekday = 7 WHERE id = v_client;
    INSERT INTO client_card_results VALUES ('meeting day 7 refused', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO client_card_results VALUES ('meeting day 7 refused', true);
  END;

  UPDATE public.clients SET meeting_weekday = 1 WHERE id = v_client;
  INSERT INTO client_card_results SELECT 'meeting day Monday saved', meeting_weekday = 1 FROM public.clients WHERE id = v_client;

  BEGIN
    UPDATE public.clients SET responsible_campaigner_id = v_other WHERE id = v_client;
    INSERT INTO client_card_results VALUES ('campaigner off the team refused', false);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    INSERT INTO client_card_results VALUES ('campaigner off the team refused', v_message = 'responsible_campaigner_not_on_team');
  END;

  UPDATE public.clients SET responsible_campaigner_id = v_on_team WHERE id = v_client;
  INSERT INTO client_card_results SELECT 'team campaigner saved', responsible_campaigner_id = v_on_team FROM public.clients WHERE id = v_client;

  DELETE FROM public.client_team WHERE client_id = v_client AND campaigner_id = v_on_team;
  INSERT INTO client_card_results SELECT 'leaving the team clears it', responsible_campaigner_id IS NULL FROM public.clients WHERE id = v_client;
END;
$test$;

INSERT INTO client_card_results SELECT 'guard closed to authenticated',
  NOT has_function_privilege('authenticated', 'public.clients_responsible_campaigner_guard()', 'EXECUTE');

DO $$ BEGIN IF EXISTS (SELECT 1 FROM client_card_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Client card pilot fields regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM client_card_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
