-- AIOS × Claude: switch on the BYO Claude connector (claude-byo-mcp) for Marketing Captain.
--
-- David's go-ahead (Dec 23, 2026): Marketing Captain connects its own Claude and sees only
-- that org. One row in tenant_claude_settings for the Production org
-- 2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019, the same as 20261219180000_claude_byo_dmm_on and
-- 20261216120000_claude_byo_psagot_on. Where that org does not exist (Staging, Preview
-- branches) nothing is written.
--
-- Triggers fired: trg_tenant_claude_settings_updated_at (on conflict update only).
-- Rollback: UPDATE public.tenant_claude_settings SET claude_byo_enabled = false
--   WHERE tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019';
DO $$
DECLARE
  v_tenant constant uuid := '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = v_tenant) THEN
    RAISE NOTICE 'claude_byo_marketing_captain_on: org % not here, skipped', v_tenant;
    RETURN;
  END IF;

  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled)
  VALUES (v_tenant, true)
  ON CONFLICT (tenant_id) DO UPDATE SET claude_byo_enabled = true;
END;
$$;
