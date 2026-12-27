-- The owner's request (27.12): in the פ.ד פסגות org, זומי answers on its own WhatsApp line only.
-- Its connection was saved for any line of the org, so it also answered on the org's other line,
-- and its people had to open each chat with the wake word. On its own line they do not.
--
-- The move is tenant_claude_link_move's, run for the connection's owner (the only one it accepts),
-- so its checks and the Vault names stay in one place. The wake word and the allowed phones stay as
-- they are: who may write to זומי does not change.
--
-- Pinned to one connection that is still on "any line". A database without it, or one where the
-- owner has already moved it, is left as is. A refused move warns instead of stopping the
-- migrations after it.
--
-- Triggers fired: the updated_at triggers of tenant_claude_links and tenant_claude_routes.
-- Rollback: the owner picks "any line" for the connection on the org Claude card.
DO $move$
DECLARE
  v_tenant constant uuid := 'ac7f9a3e-a042-4a64-afea-53e21a544d3d';
  v_link constant uuid := '54ec1cdd-5059-4028-b5c7-33b3d8882b05';
  v_line constant uuid := '3ce9220c-f16a-4f1f-8aa5-141eff364ffe';
  v_claims constant text := coalesce(current_setting('request.jwt.claims', true), '');
  v_owner uuid;
BEGIN
  SELECT l.user_id INTO v_owner
  FROM public.tenant_claude_links l
  WHERE l.id = v_link AND l.tenant_id = v_tenant AND l.integration_id IS NULL;
  IF v_owner IS NULL THEN
    RAISE NOTICE 'psagot_zumi_line: no connection on any line to move';
    RETURN;
  END IF;

  BEGIN
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    PERFORM public.tenant_claude_link_move(v_tenant, v_link, v_line);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'psagot_zumi_line: the connection was not moved: %', SQLERRM;
  END;
  PERFORM set_config('request.jwt.claims', v_claims, true);
END;
$move$;
