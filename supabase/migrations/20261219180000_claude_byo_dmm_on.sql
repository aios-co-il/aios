-- AIOS × Claude: switch on the BYO Claude connector (claude-byo-mcp) for DMM.
--
-- David's go-ahead (Dec 19, via Lilo): DMM connects its own Claude and sees only that org.
-- One row in tenant_claude_settings for the Production org 6ad8f321-25db-4a04-8e44-e57a7c8961b2,
-- the same as 20261216120000_claude_byo_psagot_on. Where that org does not exist (Staging,
-- Preview branches) nothing is written.
--
-- Triggers fired: trg_tenant_claude_settings_updated_at (on conflict update only).
-- Rollback: UPDATE public.tenant_claude_settings SET claude_byo_enabled = false
--   WHERE tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
DO $$
DECLARE
  v_tenant constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = v_tenant) THEN
    RAISE NOTICE 'claude_byo_dmm_on: org % not here, skipped', v_tenant;
    RETURN;
  END IF;

  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled)
  VALUES (v_tenant, true)
  ON CONFLICT (tenant_id) DO UPDATE SET claude_byo_enabled = true;
END;
$$;
