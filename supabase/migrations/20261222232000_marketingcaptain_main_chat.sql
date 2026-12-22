-- MarketingCaptain's app chat is one chat, with its main agent (לילו), as David
-- asked on 22.12: "לילו היא הצ'אט הראשי". The chat stops listing the other
-- brains (supabase/functions/_shared/carmen/main-chat.ts); their rows stay
-- active, because meeting summaries, WhatsApp and the model fallback use them.
--
-- Pinned by tenant and slug: one row in Production, none on a database without
-- the org (Staging, Preview).
-- Triggers fired: the table's updated_at trigger, if any.
-- Safe to re-run. Undo: UPDATE ... SET config = config - 'main_chat'.

UPDATE public.agent_brain_routes
SET config = COALESCE(config, '{}'::jsonb) || '{"main_chat": true}'::jsonb
WHERE tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
  AND slug = 'internal'
  AND config->'main_chat' IS DISTINCT FROM 'true'::jsonb;
