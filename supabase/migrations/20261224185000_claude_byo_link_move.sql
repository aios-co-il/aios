-- AIOS × Claude: a user moves their own saved Claude connection to another WhatsApp line of the
-- org without pasting the routine's URL and token again. No permission changes: the same people
-- who may save a connection may move theirs, and nobody sees or moves another person's.
--
-- tenant_claude_my_connections(...): the caller's own live connections in the org, for the screen.
--                                    Never returns the URL, the token or their Vault names.
-- tenant_claude_link_move(...):      moves one of them to another line (NULL = any line).
--
-- Triggers fired: the updated_at triggers of tenant_claude_links and tenant_claude_routes.
-- Rollback: DROP both functions. Connections already moved stay valid.

CREATE OR REPLACE FUNCTION public.tenant_claude_my_connections(p_tenant_id uuid)
RETURNS TABLE (link_id uuid, integration_id uuid, wake_word text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT l.id, l.integration_id, r.wake_word
  FROM public.tenant_claude_links l
  JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
  JOIN public.tenant_users tu ON tu.tenant_id = l.tenant_id AND tu.user_id = l.user_id
  WHERE l.tenant_id = p_tenant_id
    AND l.user_id = auth.uid()
    AND l.status <> 'disabled'
    AND r.active
    AND r.delivery = 'routine_fire'
  ORDER BY l.created_at;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_my_connections(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_my_connections(uuid) TO authenticated;

-- Moves the caller's own live connection to another active line of the org and returns its route
-- id. The wake word and phones stay. tenant_claude_route_save then checks that the caller may
-- connect and that the phone and word are free on the new line; a refusal undoes the move.
CREATE OR REPLACE FUNCTION public.tenant_claude_link_move(
  p_tenant_id uuid,
  p_link_id uuid,
  p_integration_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_link public.tenant_claude_links%ROWTYPE;
  v_word text;
  v_phones text[];
  v_suffix text;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu WHERE tu.tenant_id = p_tenant_id AND tu.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_move: you are not a member of this org';
  END IF;
  IF NOT COALESCE(
    (SELECT s.claude_byo_enabled FROM public.tenant_claude_settings s WHERE s.tenant_id = p_tenant_id),
    false
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_move: Claude is not switched on for this org';
  END IF;
  IF p_integration_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.tenant_integrations ti
    WHERE ti.id = p_integration_id
      AND ti.tenant_id = p_tenant_id
      AND ti.integration_type = 'manus_wa'
      AND ti.is_active
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_move: this is not an active WhatsApp line of the org';
  END IF;

  -- Taken before the link is read, in the order every other save takes them.
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant_claude_route_save:' || p_tenant_id::text, 0));
  SELECT * INTO v_link FROM public.tenant_claude_links
  WHERE id = p_link_id AND tenant_id = p_tenant_id AND user_id = v_user AND status <> 'disabled';
  SELECT r.wake_word, r.allowed_phones INTO v_word, v_phones FROM public.tenant_claude_routes r
  WHERE r.tenant_id = p_tenant_id AND r.link_id = v_link.id AND r.active AND r.delivery = 'routine_fire';
  IF v_word IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_link_move: you have no such Claude connection';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.tenant_claude_links k
    WHERE k.tenant_id = p_tenant_id
      AND k.user_id = v_user
      AND k.id <> v_link.id
      AND k.integration_id IS NOT DISTINCT FROM p_integration_id
  ) THEN
    RAISE EXCEPTION 'tenant_claude_link_move: you already saved a Claude connection on this line';
  END IF;

  -- The Vault names carry the line, as tenant_claude_link_save builds them. Left as they were, the
  -- next connection saved on the old line would overwrite this one's URL and token.
  v_suffix := replace(p_tenant_id::text, '-', '') || '_' || left(replace(v_user::text, '-', ''), 12)
    || coalesce('_' || left(replace(p_integration_id::text, '-', ''), 12), '');
  PERFORM vault.update_secret(s.id, new_name => 'claude_fire_url_' || v_suffix)
  FROM vault.secrets s WHERE s.name = v_link.fire_url_secret;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tenant_claude_link_move: the saved routine is missing, save it again';
  END IF;
  PERFORM vault.update_secret(s.id, new_name => 'claude_fire_token_' || v_suffix)
  FROM vault.secrets s WHERE s.name = v_link.fire_token_secret;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tenant_claude_link_move: the saved routine is missing, save it again';
  END IF;

  UPDATE public.tenant_claude_links
  SET integration_id = p_integration_id,
      fire_url_secret = 'claude_fire_url_' || v_suffix,
      fire_token_secret = 'claude_fire_token_' || v_suffix
  WHERE id = v_link.id AND tenant_id = p_tenant_id;
  RETURN public.tenant_claude_route_save(p_tenant_id, v_word, v_phones, p_integration_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_link_move(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_link_move(uuid, uuid, uuid) TO authenticated;
