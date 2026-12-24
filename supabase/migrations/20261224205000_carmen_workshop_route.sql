-- The workshop chat (Carmen's creation screen) can talk to a Claude project of its own instead
-- of Carmen: a route with purpose 'workshop' holds that project's dedicated session. It never
-- takes the chat's or WhatsApp's messages (those read purpose 'chat' only), so adding one
-- changes no existing route and no access rule.
ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_purpose_chk;

ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_purpose_chk
  CHECK (purpose IN ('chat', 'meeting_summary', 'workshop'));

COMMENT ON COLUMN public.carmen_project_routes.purpose IS
  'chat: Carmen hands users'' messages to the project. meeting_summary: the project writes the org''s meeting summaries and never receives chat (aios#1769). workshop: the workshop screen''s chat goes to this project''s dedicated session, for its owner only.';

-- One workshop route per owner in an org.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_project_routes_one_workshop_route
  ON public.carmen_project_routes (tenant_id, owner_user_id)
  WHERE purpose = 'workshop';
