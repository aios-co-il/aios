-- Lilo's skin images get their own place, so Carmen's built-in skins come back (19.12, via Lilo).
--
-- Uploaded skin images are now kept per character (_shared/carmen/skin-uploads.ts): Carmen's in
-- ai_agents.metadata.visual_identity.skins, a Mini Me pack's (לילו) in
-- visual_identity.pack_skins.<pack>. MarketingCaptain's assistant (agent 8cdb9373, named לילו)
-- uploaded Lilo pictures for the copywriter and campaigner skins, and they replaced Carmen's
-- built-in portraits everywhere. This moves that agent's skin uploads to pack_skins.lilo.
-- The row is matched by id AND tenant, and only when pack_skins.lilo is still empty, so a
-- re-run, or an environment without this row (Staging, local), changes nothing.
--
-- Triggers fired: ai_agents' updated_at trigger on UPDATE.
-- Rollback: UPDATE public.ai_agents SET metadata = jsonb_set(metadata #- '{visual_identity,pack_skins,lilo}',
--   '{visual_identity,skins}', metadata->'visual_identity'->'pack_skins'->'lilo')
--   WHERE id = '8cdb9373-a370-4ae4-8e90-b5a7c35ab492';
UPDATE public.ai_agents
SET metadata = jsonb_set(
  jsonb_set(
    metadata,
    '{visual_identity,pack_skins}',
    coalesce(metadata->'visual_identity'->'pack_skins', '{}'::jsonb)
      || jsonb_build_object('lilo', metadata->'visual_identity'->'skins'),
    true
  ),
  '{visual_identity,skins}',
  '{}'::jsonb,
  true
)
WHERE id = '8cdb9373-a370-4ae4-8e90-b5a7c35ab492'
  AND tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
  AND jsonb_typeof(metadata->'visual_identity'->'skins') = 'object'
  AND metadata->'visual_identity'->'skins' <> '{}'::jsonb
  AND coalesce(metadata->'visual_identity'->'pack_skins'->'lilo', '{}'::jsonb) = '{}'::jsonb;
