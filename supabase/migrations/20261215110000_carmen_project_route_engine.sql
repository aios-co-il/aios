-- The owner's engine switch: when Claude is down or out of credit, the owner writes
-- "עבור לקורסר" on WhatsApp (or picks it in the app's project settings) and what would go to a
-- Claude project goes to Cursor (or Grok) Direct instead, until "עבור לקלוד".
--
-- carmen_project_routes.engine: what the route's messages run on. Every existing row stays on
-- "claude", so nothing changes until the owner switches. No RLS or grant change: the owner
-- already edits their own rows. Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS engine text NOT NULL DEFAULT 'claude';

-- The three engines the WhatsApp direct channel serves (whatsapp-direct-logic.ts).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'carmen_project_routes_engine_check'
  ) THEN
    ALTER TABLE public.carmen_project_routes
      ADD CONSTRAINT carmen_project_routes_engine_check
      CHECK (engine IN ('claude', 'cursor', 'grok'));
  END IF;
END $$;

COMMENT ON COLUMN public.carmen_project_routes.engine IS
  'What the route''s messages run on: claude (the project), cursor or grok (Direct). Switched by "עבור לקורסר" on WhatsApp or in the app.';
