-- An org can run on AIOS's keys without opening live calls and read-aloud in the app to every
-- member at AIOS's cost.
--
-- org_ai_keys.aios_app_voice: on AIOS's keys, whether a member without a personal key may use voice
-- in the app. Default true, which is how 'aios' works today. false: they need a personal key, as
-- in an org nobody chose for. Ignored for 'org', whose voice is on its own keys.
--
-- Access: no change. The row's policies apply to the new column: members read, a super admin writes.
-- Rollback: ALTER TABLE public.org_ai_keys DROP COLUMN aios_app_voice;
ALTER TABLE public.org_ai_keys
  ADD COLUMN IF NOT EXISTS aios_app_voice boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.org_ai_keys.aios_app_voice IS
  'On AIOS''s keys: whether members without a personal key may use calls and read-aloud in the app.';

-- David's choices for one org: its agents run on AIOS's keys (30.12), and a member's voice in the
-- app stays on their own key (28.12). Does nothing where the org doesn't exist or already chose.
INSERT INTO public.org_ai_keys (tenant_id, key_source, aios_app_voice)
SELECT id, 'aios', false
FROM public.tenants
WHERE id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2'
ON CONFLICT (tenant_id) DO NOTHING;
