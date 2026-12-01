-- Supplier invoices name a supplier of their own tenant
-- (20261201090000_supplier_invoice_same_tenant_supplier, AIO-608): a finance
-- writer adds and edits invoices for their tenant's suppliers, and can neither
-- add an invoice for another tenant's supplier nor move one to it. A super
-- admin acting in the tenant meets the same rule. Synthetic users, tenants
-- and rows inside one transaction that is rolled back.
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
  v_super uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_own_supplier uuid;
  v_foreign_supplier uuid;
  v_invoice uuid := gen_random_uuid();
  v_supplier uuid;
  v_name text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-invoice-supplier-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_super, v_other]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-is-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK foreign', 'qa-is-foreign-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_foreign, v_other, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_own),
    (v_super, 'super_admin', NULL),
    (v_other, 'owner', v_foreign);
  -- The super admin belongs to no tenant and acts in the first one.
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_own), (v_super, v_own), (v_other, v_foreign);
  INSERT INTO public.suppliers (tenant_id, name, type)
  VALUES (v_own, 'QA supplier own', 'other') RETURNING id INTO v_own_supplier;
  INSERT INTO public.suppliers (tenant_id, name, type)
  VALUES (v_foreign, 'QA supplier foreign', 'other') RETURNING id INTO v_foreign_supplier;

  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;

  -- Adds: refused for the other tenant's supplier, allowed for their own.
  BEGIN
    INSERT INTO public.supplier_invoices (tenant_id, supplier_id, invoice_name)
    VALUES (v_own, v_foreign_supplier, 'QA foreign supplier');
    RAISE EXCEPTION 'an invoice for another tenant''s supplier must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.supplier_invoices (id, tenant_id, supplier_id, invoice_name)
  VALUES (v_invoice, v_own, v_own_supplier, 'QA own supplier');

  -- Edits: refused when they move the invoice to the other tenant's supplier.
  BEGIN
    UPDATE public.supplier_invoices
    SET supplier_id = v_foreign_supplier
    WHERE id = v_invoice;
    RAISE EXCEPTION 'moving an invoice to another tenant''s supplier must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public.supplier_invoices SET invoice_name = 'QA renamed' WHERE id = v_invoice;
  RESET ROLE;

  -- A super admin acting in the tenant meets the same rule.
  PERFORM pg_temp.qa_sign_in(v_super);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.supplier_invoices (tenant_id, supplier_id, invoice_name)
    VALUES (v_own, v_foreign_supplier, 'QA super admin foreign supplier');
    RAISE EXCEPTION 'a super admin''s invoice for another tenant''s supplier must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.supplier_invoices (tenant_id, supplier_id, invoice_name)
  VALUES (v_own, v_own_supplier, 'QA super admin own supplier');
  RESET ROLE;

  SELECT supplier_id, invoice_name INTO v_supplier, v_name
  FROM public.supplier_invoices WHERE id = v_invoice;
  IF v_supplier IS DISTINCT FROM v_own_supplier OR v_name IS DISTINCT FROM 'QA renamed' THEN
    RAISE EXCEPTION 'the invoice must keep its own supplier and take the edit, got % / %',
      v_supplier, v_name;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.supplier_invoices WHERE supplier_id = v_foreign_supplier
  ) THEN
    RAISE EXCEPTION 'no invoice may name the other tenant''s supplier';
  END IF;

  RAISE NOTICE 'supplier_invoice_same_tenant_supplier: all checks passed';
END
$test$;

ROLLBACK;
