-- Marking a route as the owner's default unmarks their previous default in the same write
-- (aios#1736). The swap runs inside the route's own INSERT or UPDATE, so a write that fails
-- (for example on a taken trigger word) keeps the previous default. Runs as the caller: RLS
-- still decides which routes they may change.
CREATE OR REPLACE FUNCTION public.carmen_project_route_take_default()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.carmen_project_routes
     SET is_default = false
   WHERE tenant_id = NEW.tenant_id
     AND owner_user_id = NEW.owner_user_id
     AND id <> NEW.id
     AND is_default
     AND active;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.carmen_project_route_take_default() IS
  'Unmarks the owner''s other active default when a route becomes their active default (aios#1736).';

DROP TRIGGER IF EXISTS carmen_project_route_take_default ON public.carmen_project_routes;
CREATE TRIGGER carmen_project_route_take_default
  BEFORE INSERT OR UPDATE OF is_default, active, tenant_id, owner_user_id
  ON public.carmen_project_routes
  FOR EACH ROW
  WHEN (NEW.is_default AND NEW.active)
  EXECUTE FUNCTION public.carmen_project_route_take_default();

REVOKE EXECUTE ON FUNCTION public.carmen_project_route_take_default() FROM PUBLIC, anon, authenticated;
