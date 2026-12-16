-- Stop exposing tenant membership to unauthenticated PostgREST callers.

CREATE OR REPLACE FUNCTION public.get_user_tenant_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT tenant_id FROM (
    SELECT tenant_id FROM public.user_active_tenant WHERE user_id = _user_id
    UNION ALL
    SELECT tenant_id FROM (
      SELECT tenant_id
      FROM public.tenant_users
      WHERE user_id = _user_id
      ORDER BY created_at ASC
      LIMIT 1
    ) fallback
  ) sub
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO service_role;

-- Legacy read policy allowed every task-attachments object without signing in.
DROP POLICY IF EXISTS "Users can view task attachments" ON storage.objects;

-- Invoice file policies apply to authenticated callers only (anon must not evaluate
-- get_user_tenant_id while checking storage.objects).
DROP POLICY IF EXISTS "tenant members view invoice files" ON storage.objects;
CREATE POLICY "tenant members view invoice files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'invoices'
    AND (
      (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      OR public.is_super_admin(auth.uid())
    )
  );

DROP POLICY IF EXISTS "tenant members upload invoice files" ON storage.objects;
CREATE POLICY "tenant members upload invoice files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'invoices'
    AND (
      (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      OR public.is_super_admin(auth.uid())
    )
  );

DROP POLICY IF EXISTS "tenant members delete invoice files" ON storage.objects;
CREATE POLICY "tenant members delete invoice files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'invoices'
    AND (
      (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      OR public.is_super_admin(auth.uid())
    )
  );

-- Baseline tenant-logo storage policies used (bucket = logos AND super) OR folder =
-- get_user_tenant_id(), so the folder branch ran on every bucket (including anon
-- reads) and required anon to execute this function. Scope the tenant check to
-- the tenant-logos bucket only.
DROP POLICY IF EXISTS "Tenant members can view their tenant logo" ON storage.objects;
CREATE POLICY "Tenant members can view their tenant logo"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_super_admin(auth.uid())
      OR (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "Owners can delete tenant logo" ON storage.objects;
CREATE POLICY "Owners can delete tenant logo"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'owner'::public.app_role)
        AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      )
    )
  );

DROP POLICY IF EXISTS "Owners can update tenant logo" ON storage.objects;
CREATE POLICY "Owners can update tenant logo"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'owner'::public.app_role)
        AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      )
    )
  );

DROP POLICY IF EXISTS "Owners can upload tenant logo" ON storage.objects;
CREATE POLICY "Owners can upload tenant logo"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'tenant-logos'
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'owner'::public.app_role)
        AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
      )
    )
  );

DROP POLICY IF EXISTS "Users can view attachments from their tenant" ON storage.objects;
CREATE POLICY "Users can view attachments from their tenant"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'entity-attachments'
    AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
  );

DROP POLICY IF EXISTS "Users can upload attachments to their tenant folder" ON storage.objects;
CREATE POLICY "Users can upload attachments to their tenant folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'entity-attachments'
    AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
  );

DROP POLICY IF EXISTS "Users can delete attachments from their tenant" ON storage.objects;
CREATE POLICY "Users can delete attachments from their tenant"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'entity-attachments'
    AND (storage.foldername(name))[1] = public.get_user_tenant_id(auth.uid())::text
  );