-- AIOS × Claude: switch on the BYO Claude connector (claude-byo-mcp) for פ.ד פסגות only.
--
-- David's go-ahead (Dec 16): Danny of פ.ד פסגות connects his own Claude and sees only that org.
-- One row in tenant_claude_settings for the Production org ac7f9a3e-a042-4a64-afea-53e21a544d3d.
-- Where that org does not exist (Staging, Preview branches) nothing is written.
--
-- Triggers fired: trg_tenant_claude_settings_updated_at (on conflict update only).
-- Read-only check before: Production has no tenant_claude_settings row for this org.
-- Rollback: UPDATE public.tenant_claude_settings SET claude_byo_enabled = false
--   WHERE tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d';
DO $$
DECLARE
  v_tenant constant uuid := 'ac7f9a3e-a042-4a64-afea-53e21a544d3d';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = v_tenant) THEN
    RAISE NOTICE 'claude_byo_psagot_on: org % not here, skipped', v_tenant;
    RETURN;
  END IF;

  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled)
  VALUES (v_tenant, true)
  ON CONFLICT (tenant_id) DO UPDATE SET claude_byo_enabled = true;
END;
$$;
