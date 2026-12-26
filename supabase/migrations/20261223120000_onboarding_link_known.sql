-- What the onboarding chat already knows about the business owner when the link is made, so it
-- greets them by name and does not ask again for what they already gave. The site chat fills it
-- from the details given in that same conversation (name, business, what they need); a link made
-- from a card leaves it empty and the chat reads the card's name instead.
--
-- No RLS or grant change: onboarding_links stays service-role only, as before. No trigger fires
-- on onboarding_links. Existing rows get the empty default and behave as before.

ALTER TABLE public.onboarding_links
  ADD COLUMN known jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(known) = 'object' AND pg_column_size(known) <= 4096);

COMMENT ON COLUMN public.onboarding_links.known IS
  'Known before the chat: {name, business, need} from the conversation that made the link. Shown to the bot as known facts, never as answers.';
