-- crm_dashboards_type_check (20261211131000): an organization dashboard (no
-- agency, no client) can be saved; an unknown type is still refused.
-- Synthetic tenant inside one transaction that is rolled back.
BEGIN;

DO $$
DECLARE
  t uuid;
  d uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA org dashboard', 'qa-org-dashboard-' || gen_random_uuid())
  RETURNING id INTO t;

  INSERT INTO public.crm_dashboards (tenant_id, name, dashboard_type)
  VALUES (t, 'Org', 'organization')
  RETURNING id INTO d;
  IF d IS NULL THEN
    RAISE EXCEPTION 'organization dashboard was not saved';
  END IF;

  BEGIN
    INSERT INTO public.crm_dashboards (tenant_id, name, dashboard_type)
    VALUES (t, 'Bad', 'personal');
    RAISE EXCEPTION 'unknown dashboard_type was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

ROLLBACK;
