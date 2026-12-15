-- aios#1736: Lilo becomes the owner's default. A private message from the owner (WhatsApp on
-- Carmen's line, or the app chat) that names no project and is not addressed to Carmen goes to
-- the owner's default route instead of Carmen's own model. Carmen still answers when the
-- default project cannot take the message.
--
-- carmen_project_routes.is_default: at most one active default per owner in an org.
-- Changes no existing row (every route starts as not default). Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.carmen_project_routes.is_default IS
  'The owner''s private messages that name no project and not Carmen go to this route (aios#1736).';

-- One active default per owner in an org.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_project_routes_one_default_idx
  ON public.carmen_project_routes (tenant_id, owner_user_id)
  WHERE is_default AND active;
