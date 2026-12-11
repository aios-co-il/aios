-- Client group "reports" level: answer_client_reports needs allow_client_contacts. Every write rolls back.
BEGIN;
CREATE TEMP TABLE group_reports_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  v_tenant uuid; v_agency uuid; v_client uuid; v_group uuid; v_row uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK group reports', 'qa-group-reports-' || gen_random_uuid()) RETURNING id INTO v_tenant;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK agency', v_tenant) RETURNING id INTO v_agency;
  INSERT INTO public.clients (tenant_id, agency_id, name) VALUES (v_tenant, v_agency, 'QA group reports') RETURNING id INTO v_client;
  INSERT INTO public.whatsapp_groups (tenant_id, group_chat_id, group_name)
    VALUES (v_tenant, 'qa-reports-' || gen_random_uuid() || '@g.us', 'QA reports group') RETURNING id INTO v_group;

  INSERT INTO public.carmen_client_group_access (tenant_id, client_id, whatsapp_group_id)
    VALUES (v_tenant, v_client, v_group) RETURNING id INTO v_row;
  INSERT INTO group_reports_results SELECT 'off by default', answer_client_reports IS FALSE
    FROM public.carmen_client_group_access WHERE id = v_row;

  UPDATE public.carmen_client_group_access SET answer_client_reports = true WHERE id = v_row;
  INSERT INTO group_reports_results SELECT 'saved with client contacts', answer_client_reports
    FROM public.carmen_client_group_access WHERE id = v_row;

  BEGIN
    UPDATE public.carmen_client_group_access SET allow_client_contacts = false WHERE id = v_row;
    INSERT INTO group_reports_results VALUES ('refused without client contacts', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO group_reports_results VALUES ('refused without client contacts', true);
  END;
END;
$test$;

DO $$ BEGIN IF EXISTS (SELECT 1 FROM group_reports_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Group access client reports regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM group_reports_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
