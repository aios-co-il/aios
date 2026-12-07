-- Supplier invoices read from Gmail (20261206180000_gmail_invoice_auto_import,
-- 20261207090000_supplier_invoice_intake_via_claude): a message part is stored
-- once per tenant, the new supplier categories exist, and the Gmail switch
-- table is dropped. Synthetic tenant and rows inside one transaction that is
-- rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_own uuid;
  v_supplier uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-gi-own-' || v_tag) RETURNING id INTO v_own;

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

  -- The Gmail switch table is gone; AIOS no longer reads Gmail for invoices.
  IF to_regclass('public.gmail_invoice_imports') IS NOT NULL THEN
    RAISE EXCEPTION 'gmail_invoice_imports must be dropped';
  END IF;

  RAISE NOTICE 'supplier_invoice_gmail_dedupe: all checks passed';
END
$test$;

ROLLBACK;
