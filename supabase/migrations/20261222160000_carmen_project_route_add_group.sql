-- A route's owner brings a WhatsApp group to their Claude project by writing there with its
-- name (project-routes/group-claim.ts): the group joins that route's allowed_groups. One
-- statement, so two messages at once add it once, and a group another route of the org
-- already lists is never taken from it. Service role only (manus-wa-webhook).
CREATE OR REPLACE FUNCTION public.carmen_project_route_add_group(
  p_route_id uuid,
  p_group_chat_id text
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  WITH added AS (
    UPDATE public.carmen_project_routes route
      SET allowed_groups = array_append(route.allowed_groups, p_group_chat_id)
      WHERE route.id = p_route_id
        AND route.active
        AND NOT (p_group_chat_id = ANY (route.allowed_groups))
        AND NOT EXISTS (
          SELECT 1 FROM public.carmen_project_routes other
          WHERE other.tenant_id = route.tenant_id
            AND p_group_chat_id = ANY (other.allowed_groups))
      RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM added);
$$;

REVOKE ALL ON FUNCTION public.carmen_project_route_add_group(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_project_route_add_group(uuid, text) TO service_role;
