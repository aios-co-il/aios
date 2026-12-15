-- kapso_whatsapp_lines (20261207203000_kapso_whatsapp_lines): only the
-- service role reaches it, and one number belongs to one organization.
-- Synthetic rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tenant_a uuid := gen_random_uuid();
  v_tenant_b uuid := gen_random_uuid();
  v_line_a uuid;
  v_line_b uuid;
BEGIN
  IF has_table_privilege('authenticated', 'public.kapso_whatsapp_lines', 'SELECT')
     OR has_table_privilege('anon', 'public.kapso_whatsapp_lines', 'SELECT')
     OR has_table_privilege('authenticated', 'public.kapso_whatsapp_lines', 'INSERT') THEN
    RAISE EXCEPTION 'users must not reach kapso_whatsapp_lines';
  END IF;

  INSERT INTO public.tenants (id, name, slug) VALUES
    (v_tenant_a, 'QA ROLLBACK Kapso A', 'qa-kapso-a-' || v_tenant_a),
    (v_tenant_b, 'QA ROLLBACK Kapso B', 'qa-kapso-b-' || v_tenant_b);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, settings)
  VALUES (v_tenant_a, 'qa_rollback_kapso', '{}'::jsonb) RETURNING id INTO v_line_a;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, settings)
  VALUES (v_tenant_b, 'qa_rollback_kapso', '{}'::jsonb) RETURNING id INTO v_line_b;

  INSERT INTO public.kapso_whatsapp_lines
    (integration_id, tenant_id, kapso_customer_id, phone_number_id)
  VALUES (v_line_a, v_tenant_a, 'cust-a', '555');

  BEGIN
    INSERT INTO public.kapso_whatsapp_lines
      (integration_id, tenant_id, kapso_customer_id, phone_number_id)
    VALUES (v_line_b, v_tenant_b, 'cust-b', '555');
    RAISE EXCEPTION 'a number must not join a second organization';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  DELETE FROM public.tenant_integrations WHERE id = v_line_a;
  IF EXISTS (SELECT 1 FROM public.kapso_whatsapp_lines WHERE integration_id = v_line_a) THEN
    RAISE EXCEPTION 'removing a line must remove its Kapso row';
  END IF;
END
$test$;
ROLLBACK;
