-- Links an agency client row to the child tenant created for that client (idempotent create-org-for-client).

CREATE TABLE IF NOT EXISTS public.client_tenant_provisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  source_tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  child_tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  child_client_id uuid REFERENCES public.clients (id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_tenant_provisions_source_client_id_key UNIQUE (source_client_id),
  CONSTRAINT client_tenant_provisions_child_tenant_id_key UNIQUE (child_tenant_id)
);

COMMENT ON TABLE public.client_tenant_provisions IS
  'One child tenant per agency client from create-org-for-client; prevents duplicate orgs on repeat clicks.';

CREATE INDEX IF NOT EXISTS idx_client_tenant_provisions_source_tenant
  ON public.client_tenant_provisions (source_tenant_id);

ALTER TABLE public.client_tenant_provisions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.client_tenant_provisions FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.client_tenant_provisions TO authenticated;
GRANT ALL ON TABLE public.client_tenant_provisions TO service_role;

-- Agency members of the source tenant may see whether a client already has a child org.
CREATE POLICY client_tenant_provisions_select_source_tenant
  ON public.client_tenant_provisions
  FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin ((SELECT auth.uid ()))
    OR source_tenant_id IN (
      SELECT tu.tenant_id
      FROM public.tenant_users AS tu
      WHERE tu.user_id = (SELECT auth.uid ())
    )
  );