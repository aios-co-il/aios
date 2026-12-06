-- aios#1624: a project route may name WhatsApp groups whose every message goes to that project.
-- The route's owner (a super admin, by the table's RLS) lists them; anyone in such a group then
-- writes into the project's session, and its answers go back to the group.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS allowed_groups text[] NOT NULL DEFAULT '{}';

-- True when every listed id is a WhatsApp group JID (…@g.us).
CREATE OR REPLACE FUNCTION public.carmen_project_group_ids_valid(p_groups text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(bool_and(g ~ '^[0-9-]+@g\.us$'), true)
  FROM unnest(p_groups) AS g
$$;

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_allowed_groups_check;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_allowed_groups_check
  CHECK (public.carmen_project_group_ids_valid(allowed_groups));

CREATE INDEX IF NOT EXISTS carmen_project_routes_allowed_groups_idx
  ON public.carmen_project_routes USING gin (allowed_groups)
  WHERE active;

COMMENT ON COLUMN public.carmen_project_routes.allowed_groups IS
  'WhatsApp group JIDs (…@g.us) whose every message goes to this project; answers return to the group.';
