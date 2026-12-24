-- A connection that points at another one (shared_from_integration_id) is
-- linked by someone who manages the source connection.

-- Checks, for a signed-in caller, that they may share the source connection:
-- their own one, in an organization they belong to, or one of an organization
-- they administer (super admins included). Server writes carry no user.
CREATE OR REPLACE FUNCTION public.tenant_integrations_check_shared_source()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.shared_from_integration_id IS NULL OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- An edit that keeps the link and the organization is not a new share.
  IF TG_OP = 'UPDATE'
    AND NEW.shared_from_integration_id IS NOT DISTINCT FROM OLD.shared_from_integration_id
    AND NEW.tenant_id IS NOT DISTINCT FROM OLD.tenant_id THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.tenant_integrations src
    WHERE src.id = NEW.shared_from_integration_id
      AND (
        public.caller_is_tenant_admin(src.tenant_id)
        OR (src.user_id = auth.uid() AND public.user_is_tenant_member(src.tenant_id))
      )
  ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'tenant_integrations: the caller may not share this connection'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.tenant_integrations_check_shared_source() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tenant_integrations_check_shared_source ON public.tenant_integrations;
CREATE TRIGGER tenant_integrations_check_shared_source
  BEFORE INSERT OR UPDATE OF shared_from_integration_id, tenant_id ON public.tenant_integrations
  FOR EACH ROW EXECUTE FUNCTION public.tenant_integrations_check_shared_source();
