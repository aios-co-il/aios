-- AIOS × Claude: BYO Claude connector for Marketing Captain, deferred.
--
-- This version already ran on Staging, where the org does not exist and nothing was written, so
-- the file stays (removing it would break the migration history) and is a no-op. The switch
-- returns as a new, later migration when it is time to turn it on:
--   INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled)
--   VALUES ('2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019', true)
--   ON CONFLICT (tenant_id) DO UPDATE SET claude_byo_enabled = true;
SELECT 1;
