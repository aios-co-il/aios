-- Daily Gmail invoice import (20261206180000_gmail_invoice_auto_import): a
-- message part is stored once per tenant, a finance writer turns the import
-- on only for their own mailbox in the tenant they act in, and only the run
-- (service role) writes the last_* status columns. Synthetic users, tenants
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
  v_other uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_supplier uuid;
  v_label text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-gmail-import-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_other]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-gi-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK foreign', 'qa-gi-foreign-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_foreign, v_other, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_own),
    (v_other, 'owner', v_foreign);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_own), (v_other, v_foreign);

  -- The new supplier categories exist.
  INSERT INTO public.suppliers (tenant_id, name, type)
  VALUES (v_own, 'QA Vercel', 'software') RETURNING id INTO v_supplier;
  INSERT INTO public.suppliers (tenant_id, name, type)
  VALUES (v_own, 'QA Meta', 'advertising');

  -- A message part is stored once per tenant.
  INSERT INTO public.supplier_invoices (tenant_id, supplier_id, gmail_message_id, gmail_part_id)
  VALUES (v_own, v_supplier, 'qa-msg', '1');
  BEGIN
    INSERT INTO public.supplier_invoices (tenant_id, supplier_id, gmail_message_id, gmail_part_id)
    VALUES (v_own, v_supplier, 'qa-msg', '1');
    RAISE EXCEPTION 'the same Gmail message part must not be stored twice in a tenant';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  -- Another part of the message, and rows typed in by hand, are not duplicates.
  INSERT INTO public.supplier_invoices (tenant_id, supplier_id, gmail_message_id, gmail_part_id)
  VALUES (v_own, v_supplier, 'qa-msg', 'body');
  INSERT INTO public.supplier_invoices (tenant_id, supplier_id, invoice_name)
  VALUES (v_own, v_supplier, 'QA manual'), (v_own, v_supplier, 'QA manual');
  -- A message id always comes with its part id.
  BEGIN
    INSERT INTO public.supplier_invoices (tenant_id, supplier_id, gmail_message_id)
    VALUES (v_own, v_supplier, 'qa-msg-2');
    RAISE EXCEPTION 'a Gmail message id without a part id must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;

  -- The import is turned on only for the user's own mailbox, in their tenant.
  BEGIN
    INSERT INTO public.gmail_invoice_imports (user_id, tenant_id)
    VALUES (v_other, v_own);
    RAISE EXCEPTION 'turning the import on for another user must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.gmail_invoice_imports (user_id, tenant_id)
    VALUES (v_owner, v_foreign);
    RAISE EXCEPTION 'turning the import on in another tenant must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.gmail_invoice_imports (user_id, tenant_id)
  VALUES (v_owner, v_own);
  UPDATE public.gmail_invoice_imports SET label_name = 'QA invoices', enabled = false
  WHERE user_id = v_owner;

  -- The run's status columns are not the user's to write.
  BEGIN
    UPDATE public.gmail_invoice_imports SET last_error = NULL WHERE user_id = v_owner;
    RAISE EXCEPTION 'a user must not write the run''s status columns';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Another user sees no one else's setting.
  PERFORM pg_temp.qa_sign_in(v_other);
  SET LOCAL ROLE authenticated;
  IF EXISTS (SELECT 1 FROM public.gmail_invoice_imports) THEN
    RAISE EXCEPTION 'a user must not read another user''s import setting';
  END IF;
  RESET ROLE;

  SELECT label_name INTO v_label FROM public.gmail_invoice_imports WHERE user_id = v_owner;
  IF v_label IS DISTINCT FROM 'QA invoices' THEN
    RAISE EXCEPTION 'the owner''s label change must be kept, got %', v_label;
  END IF;

  RAISE NOTICE 'gmail_invoice_auto_import: all checks passed';
END
$test$;

ROLLBACK;
