-- aios#1624: each project route has its own symbol, so a WhatsApp chat shows at a glance which
-- project (or Carmen herself) answered: "📣 *שיווק*", "🛠️ *CTO*". A quoted reply that opens
-- with that header goes back to the same project.
--
-- carmen_project_routes.emoji: a short symbol set in Carmen's settings; null shows 🤖.
-- Changes no existing row. Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS emoji text;

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_emoji_chk;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_emoji_chk
  CHECK (emoji IS NULL OR (char_length(emoji) BETWEEN 1 AND 8 AND emoji !~ '[[:space:]*\[\]]'));

COMMENT ON COLUMN public.carmen_project_routes.emoji IS
  'The symbol a project''s WhatsApp replies open with (null shows 🤖).';
