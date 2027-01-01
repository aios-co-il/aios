-- Marks every unread inbound message of an organization as read and returns how many. The
-- caller is a signed-in member of that organization, or a super admin.
CREATE OR REPLACE FUNCTION public.mark_all_chats_read(p_tenant_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF NOT COALESCE(
    public.user_is_tenant_member(p_tenant_id) OR public.is_super_admin(auth.uid()),
    false
  ) THEN
    RAISE EXCEPTION 'mark_all_chats_read: not a member of this organization'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.chat_messages
  SET read_at = now()
  WHERE tenant_id = p_tenant_id
    AND direction = 'inbound'
    AND read_at IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_all_chats_read(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_chats_read(uuid) TO authenticated, service_role;
