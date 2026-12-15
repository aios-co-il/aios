-- Supplier invoices now reach AIOS through the daily Claude task, which reads
-- the Gmail label with Claude's own Gmail connector and posts each message to
-- the supplier-invoice-intake function. AIOS no longer reads Gmail for
-- invoices: the daily gmail-invoice-import job is removed, and with it the
-- per-user switch table, which held only that switch and its last run.
-- supplier_invoices keeps its Gmail ids, VAT and review columns, which the
-- intake fills.

DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'gmail-invoice-import cron: pg_cron not installed, nothing to remove';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'gmail-invoice-import-daily') THEN
    RAISE NOTICE 'gmail-invoice-import cron: job not scheduled, nothing to remove';
    RETURN;
  END IF;

  PERFORM cron.unschedule('gmail-invoice-import-daily');
END;
$$;

drop table if exists public.gmail_invoice_imports;
