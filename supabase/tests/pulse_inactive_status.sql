-- Pulse status 'inactive' (20261212090000_pulse_inactive_status): every
-- status column takes it, goal statuses stay nullable, and an unknown status
-- is still refused. Synthetic rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_tenant uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_agency uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.tenants (id, name, slug)
    VALUES (v_tenant, 'QA pulse ' || v_tag, 'qa-pulse-' || v_tag);
  INSERT INTO public.agencies (id, tenant_id, name)
    VALUES (v_agency, v_tenant, 'QA agency');
  INSERT INTO public.clients (id, tenant_id, agency_id, name) VALUES
    (v_client, v_tenant, v_agency, 'QA paused client'),
    (v_other, v_tenant, v_agency, 'QA lead client');

  -- A client with no running campaign: inactive in all three columns.
  INSERT INTO public.campaign_pulse_snapshots
    (tenant_id, client_id, status, campaign_goal_mode,
     lead_goal_status, ecommerce_goal_status)
    VALUES (v_tenant, v_client, 'inactive', 'hybrid', 'inactive', 'inactive');

  -- A lead-only client keeps a null e-commerce goal status.
  INSERT INTO public.campaign_pulse_snapshots
    (tenant_id, client_id, status, campaign_goal_mode,
     lead_goal_status, ecommerce_goal_status)
    VALUES (v_tenant, v_other, 'inactive', 'leads', 'inactive', NULL);

  -- An e-commerce-only client keeps a null lead goal status.
  UPDATE public.campaign_pulse_snapshots
    SET campaign_goal_mode = 'ecommerce', lead_goal_status = NULL,
        ecommerce_goal_status = 'inactive'
    WHERE client_id = v_other;

  BEGIN
    UPDATE public.campaign_pulse_snapshots SET status = 'paused'
      WHERE client_id = v_client;
    RAISE EXCEPTION 'status: an unknown status must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.campaign_pulse_snapshots SET lead_goal_status = 'paused'
      WHERE client_id = v_client;
    RAISE EXCEPTION 'lead_goal_status: an unknown status must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.campaign_pulse_snapshots SET ecommerce_goal_status = 'paused'
      WHERE client_id = v_client;
    RAISE EXCEPTION 'ecommerce_goal_status: an unknown status must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END
$test$;
ROLLBACK;
