-- A group moved from a project to the org's group connection (20270101140000) can go back to that
-- project in one step. Until now the way back was closed: disconnecting the group dropped the link
-- to its project, and trg_carmen_project_routes_no_new_groups refused to list it there again.
--
-- claude_group_chat_return:            the project's owner, an org admin, returns the group.
-- carmen_project_routes_no_new_groups: lets a project list a group that was moved from it; every
--                                      other new group is refused as before.
--
-- Triggers fired: none on existing rows. Safe to re-run.
-- Rollback: DROP FUNCTION public.claude_group_chat_return(uuid, text); and restore
-- carmen_project_routes_no_new_groups from 20270101140000.

-- Refuses a group the route did not list before, in an org whose group connection is active.
-- Keeping or removing a listed one passes, and so does a group the connection took from this
-- route. SECURITY DEFINER, so that the rule holds for a caller who cannot read the connection.
CREATE OR REPLACE FUNCTION public.carmen_project_routes_no_new_groups()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_kept text[] := '{}';
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_kept := OLD.allowed_groups || ARRAY(
      SELECT chat.group_chat_id
      FROM public.claude_group_chats chat
      WHERE chat.tenant_id = NEW.tenant_id AND chat.work_route_id = NEW.id);
  END IF;
  IF NOT NEW.allowed_groups <@ v_kept AND EXISTS (
    SELECT 1 FROM public.claude_group_connections c
    WHERE c.tenant_id = NEW.tenant_id AND c.active
  ) THEN
    RAISE EXCEPTION 'carmen_project_routes: groups connect through the group connection'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.carmen_project_routes_no_new_groups() FROM PUBLIC, anon, authenticated;

-- Returns a moved group to the project it came from, which answers it again from the next message.
-- Only an org admin who owns that project may: its session also serves its owner's private requests.
CREATE OR REPLACE FUNCTION public.claude_group_chat_return(
  p_tenant_id uuid,
  p_group_chat_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_route uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.caller_is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'claude_group_chat_return: only an org admin can choose the groups';
  END IF;
  SELECT r.id INTO v_route
  FROM public.claude_group_chats chat
  JOIN public.carmen_project_routes r
    ON r.id = chat.work_route_id AND r.tenant_id = chat.tenant_id
  WHERE chat.tenant_id = p_tenant_id
    AND chat.group_chat_id = p_group_chat_id
    AND r.owner_user_id = auth.uid()
    AND r.active;
  IF v_route IS NULL THEN
    RAISE EXCEPTION 'claude_group_chat_return: the group did not come from an active project of yours';
  END IF;

  -- The project lists the group before the connection lets go: the trigger above asks for the link.
  UPDATE public.carmen_project_routes
  SET allowed_groups = array_append(array_remove(allowed_groups, p_group_chat_id), p_group_chat_id)
  WHERE id = v_route AND tenant_id = p_tenant_id;
  DELETE FROM public.claude_group_chats
  WHERE tenant_id = p_tenant_id AND group_chat_id = p_group_chat_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_chat_return(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_chat_return(uuid, text) TO authenticated;
