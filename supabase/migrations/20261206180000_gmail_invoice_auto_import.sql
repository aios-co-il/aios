-- Daily automatic import of supplier invoices from a connected Gmail mailbox.
--
-- A user who turns it on in Gmail settings gets a gmail_invoice_imports row;
-- once a day the gmail-invoice-import function reads the new messages under
-- that row's label, extracts supplier, amount, date and VAT, and writes
-- supplier_invoices rows with the file in the supplier-invoices bucket.
-- Nothing is sent outside AIOS.

-- Supplier categories for software and hosting tools (Vercel, Supabase, Make,
-- ElevenLabs, Ahrefs, Cloudways...) and for advertising (Meta, Google Ads).
alter type public.supplier_type add value if not exists 'software';
alter type public.supplier_type add value if not exists 'advertising';

-- Fields the import fills, and the Gmail message and part a row came from.
alter table public.supplier_invoices
  add column if not exists vat_amount numeric,
  add column if not exists currency text,
  add column if not exists invoice_number text,
  add column if not exists gmail_message_id text,
  add column if not exists gmail_part_id text,
  add column if not exists needs_review boolean not null default false;

comment on column public.supplier_invoices.gmail_message_id is
  'Gmail message the invoice was read from; with gmail_part_id it keeps a message part from being stored twice in a tenant.';
comment on column public.supplier_invoices.gmail_part_id is
  'MIME part id of the attachment, or ''body'' when the invoice is the message body itself.';
comment on column public.supplier_invoices.needs_review is
  'True when the import could not store a file or read the amount, so a person should complete the row.';

-- A message and part is stored once per tenant; rows typed in by hand carry
-- no Gmail ids, and nulls never collide.
alter table public.supplier_invoices
  drop constraint if exists supplier_invoices_gmail_part_key,
  add constraint supplier_invoices_gmail_part_key
    unique (tenant_id, gmail_message_id, gmail_part_id);

alter table public.supplier_invoices
  drop constraint if exists supplier_invoices_gmail_ids_paired,
  add constraint supplier_invoices_gmail_ids_paired
    check ((gmail_message_id is null) = (gmail_part_id is null));

-- Who imports invoices from their Gmail, from which label, and how the last run went.
create table if not exists public.gmail_invoice_imports (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  enabled boolean not null default true,
  label_name text not null default 'חשבוניות'
    check (length(btrim(label_name)) between 1 and 225),
  last_run_at timestamptz,
  last_success_at timestamptz,
  last_imported_count integer,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.gmail_invoice_imports is
  'Users whose Gmail label of supplier invoices the daily gmail-invoice-import run reads. The last_* columns are written by the run only.';

create index if not exists gmail_invoice_imports_tenant_idx
  on public.gmail_invoice_imports (tenant_id);

drop trigger if exists update_gmail_invoice_imports_updated_at on public.gmail_invoice_imports;
create trigger update_gmail_invoice_imports_updated_at
  before update on public.gmail_invoice_imports
  for each row execute function public.update_updated_at_column();

alter table public.gmail_invoice_imports enable row level security;

revoke all on public.gmail_invoice_imports from anon, authenticated;
grant select on public.gmail_invoice_imports to authenticated;
-- Users choose only whether it runs and which label; the run writes the rest.
grant insert (user_id, tenant_id, enabled, label_name) on public.gmail_invoice_imports to authenticated;
grant update (enabled, label_name) on public.gmail_invoice_imports to authenticated;
grant all on public.gmail_invoice_imports to service_role;

-- A user reads their own import setting.
drop policy if exists gmail_invoice_imports_own_select on public.gmail_invoice_imports;
create policy gmail_invoice_imports_own_select on public.gmail_invoice_imports
  for select to authenticated
  using (user_id = (select auth.uid()));

-- A finance writer turns the import on for their own mailbox, in the tenant they act in.
drop policy if exists gmail_invoice_imports_own_insert on public.gmail_invoice_imports;
create policy gmail_invoice_imports_own_insert on public.gmail_invoice_imports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
  );

-- A finance writer changes their own setting, and only in the tenant it belongs to.
drop policy if exists gmail_invoice_imports_own_update on public.gmail_invoice_imports;
create policy gmail_invoice_imports_own_update on public.gmail_invoice_imports
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
  );

-- Daily run at 04:30 UTC (06:30 or 07:30 in Israel). Skips with a NOTICE when
-- pg_cron, Vault or the project_url / service_role_key secrets are missing.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'gmail-invoice-import cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'gmail-invoice-import-daily') THEN
    RAISE NOTICE 'gmail-invoice-import cron: job already exists, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'gmail-invoice-import cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'gmail-invoice-import-daily',
    '30 4 * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/gmail-invoice-import',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 300000
      );
    $cron$
  );
END;
$$;
