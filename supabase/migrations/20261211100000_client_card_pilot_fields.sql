-- Client card fields for the semi-automatic agency pilot: the client's weekly
-- meeting day and the campaigner responsible for the account, who gets the
-- client's pulse alerts and approves its weekly update.
--
-- 1. clients.meeting_weekday: 0 = Sunday ... 6 = Saturday, NULL = not set.
-- 2. clients.responsible_campaigner_id: one of the client's own client_team
--    campaigners. The guard refuses any other campaigner, so a campaigner of
--    another tenant can never be named, and removing a campaigner from the
--    client's team clears the field.
-- No data is changed: both fields start empty on every client.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS meeting_weekday smallint,
  ADD COLUMN IF NOT EXISTS responsible_campaigner_id uuid
    REFERENCES public.campaigners (id) ON DELETE SET NULL;

ALTER TABLE public.clients
  DROP CONSTRAINT IF EXISTS clients_meeting_weekday_check;

ALTER TABLE public.clients
  ADD CONSTRAINT clients_meeting_weekday_check
    CHECK (meeting_weekday IS NULL OR meeting_weekday BETWEEN 0 AND 6);

COMMENT ON COLUMN public.clients.meeting_weekday IS
  'Weekly client meeting day: 0 = Sunday ... 6 = Saturday; NULL when not set.';

COMMENT ON COLUMN public.clients.responsible_campaigner_id IS
  'The campaigner responsible for the account; always one of the client''s client_team campaigners.';

-- Refuses a responsible campaigner who is not on the client's team.
CREATE OR REPLACE FUNCTION public.clients_responsible_campaigner_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    IF NEW.responsible_campaigner_id IS NULL THEN
      RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE'
      AND NEW.responsible_campaigner_id IS NOT DISTINCT FROM OLD.responsible_campaigner_id THEN
      RETURN NEW;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.client_team ct
      WHERE ct.client_id = NEW.id
        AND ct.campaigner_id = NEW.responsible_campaigner_id
    ) THEN
      RAISE EXCEPTION 'responsible_campaigner_not_on_team'
        USING ERRCODE = '23514',
              HINT = 'Assign the campaigner to the client first.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clients_responsible_campaigner_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS clients_responsible_campaigner_guard ON public.clients;
CREATE TRIGGER clients_responsible_campaigner_guard
  BEFORE INSERT OR UPDATE OF responsible_campaigner_id ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.clients_responsible_campaigner_guard();

-- Clears the client's responsible campaigner when that campaigner leaves the team.
CREATE OR REPLACE FUNCTION public.client_team_clear_responsible()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.clients c
    SET responsible_campaigner_id = NULL
    WHERE c.id = OLD.client_id
      AND c.responsible_campaigner_id = OLD.campaigner_id;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.client_id IS DISTINCT FROM OLD.client_id
      OR NEW.campaigner_id IS DISTINCT FROM OLD.campaigner_id THEN
      UPDATE public.clients c
      SET responsible_campaigner_id = NULL
      WHERE c.id = OLD.client_id
        AND c.responsible_campaigner_id = OLD.campaigner_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.client_team_clear_responsible() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS client_team_clear_responsible ON public.client_team;
CREATE TRIGGER client_team_clear_responsible
  AFTER UPDATE OF client_id, campaigner_id OR DELETE ON public.client_team
  FOR EACH ROW EXECUTE FUNCTION public.client_team_clear_responsible();
