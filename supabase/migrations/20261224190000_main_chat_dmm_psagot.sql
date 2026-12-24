-- App chat of DMM (כרמן) and פ.ד פסגות (זומי) is one chat, with the org's main
-- agent, as David asked on 24.12: no brain selector. Same switch as
-- MarketingCaptain's (20261222232000): config.main_chat on the internal brain's
-- row (supabase/functions/_shared/carmen/main-chat.ts). The other brains stay
-- active for the jobs that run on them (meeting summaries, WhatsApp, fallback).
--
-- Picked by org name, no ids in code; no row on a database without these orgs
-- (Staging, Preview). The agent's name comes from each org's own agent row.
-- Triggers fired: the table's updated_at trigger, if any.
-- Safe to re-run. Undo: UPDATE ... SET config = config - 'main_chat'.

UPDATE public.agent_brain_routes r
SET config = COALESCE(r.config, '{}'::jsonb) || '{"main_chat": true}'::jsonb
FROM public.tenants t
WHERE t.id = r.tenant_id
  AND t.name IN ('DMM', 'פ.ד פסגות')
  AND r.slug = 'internal'
  AND r.config->'main_chat' IS DISTINCT FROM 'true'::jsonb;
