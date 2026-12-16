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

REVOKE ALL ON FUNCTION public.get_user_tenant_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO service_role;

-- Baseline tenant-logo storage policies used (bucket = logos AND super) OR folder =
-- get_user_tenant_id(), so the folder branch ran on every bucket (including anon
-- reads) and required anon to execute this function. Scope the tenant check to
-- the tenant-logos bucket only.
DROP POLICY IF EXISTS "Tenant members can view their tenant logo" ON storage.objects;
CREATE POLICY "Tenant members can view their tenant logo"
  ON storage.objects
  FOR SELECT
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