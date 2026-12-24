-- An onboarding link can be made for no card yet (David, 23.12): staff send one plain link, the
-- chat asks the visitor's name, business and phone, saves them as a lead and binds the link to it.
-- So a link has at most one target instead of exactly one. No access change: the table keeps its
-- RLS with no policies and is still written only by the service role.
ALTER TABLE public.onboarding_links
  DROP CONSTRAINT onboarding_links_one_target;
ALTER TABLE public.onboarding_links
  ADD CONSTRAINT onboarding_links_at_most_one_target
  CHECK (client_id IS NULL OR lead_id IS NULL);
