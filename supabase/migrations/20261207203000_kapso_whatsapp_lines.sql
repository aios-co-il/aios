-- Kapso lines (docs/meta-whatsapp-official-setup.md §10): which meta_whatsapp
-- lines were connected through Kapso, for which Kapso customer and number.
-- The Kapso project key reaches every number it connected, so edge functions
-- use the key only for a line listed here, and only the service role reads
-- or writes the table (users can edit their own tenant_integrations.settings).
CREATE TABLE public.kapso_whatsapp_lines (
  integration_id uuid PRIMARY KEY
    REFERENCES public.tenant_integrations (id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  kapso_customer_id text NOT NULL,
  phone_number_id text NOT NULL,
  waba_id text,
  kapso_webhook_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One organization per number across tenants on purpose: the same Kapso
-- number in two organizations would hand one of them the other's messages.
CREATE UNIQUE INDEX kapso_whatsapp_lines_phone_number_id_key
  ON public.kapso_whatsapp_lines (phone_number_id);

CREATE INDEX kapso_whatsapp_lines_tenant_id_idx
  ON public.kapso_whatsapp_lines (tenant_id);

ALTER TABLE public.kapso_whatsapp_lines ENABLE ROW LEVEL SECURITY;

-- No policies: only the service role, which bypasses RLS, reaches the rows.
REVOKE ALL ON TABLE public.kapso_whatsapp_lines FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.kapso_whatsapp_lines TO service_role;
