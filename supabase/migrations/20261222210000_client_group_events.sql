-- One place for what happened in a client's WhatsApp groups (AIO-TBD).
--
-- The org's campaign manager (a Claude project) reads the groups, stores each
-- event worth knowing here, and twice a week writes to the client card only
-- what the campaigner did not write. Nothing here reaches the card by itself:
-- the card entry goes through record_client_card_entry, and
-- close_client_group_events then links the events to it.
--
-- New table, with its own RLS: a member of the org reads the events of the
-- clients they can see; only the service role writes. No existing policy or
-- grant changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.client_group_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The org that recorded the event; the client may be shared with it.
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  happened_at timestamptz NOT NULL,
  kind text NOT NULL,
  summary text NOT NULL,
  -- The message the event comes from; one event per message, client and org.
  source_ref text NOT NULL,
  -- open: not handled yet; in_card: written to the card; covered: the
  -- campaigner already wrote it; dropped: not worth a card entry.
  status text NOT NULL DEFAULT 'open',
  card_entry_id uuid REFERENCES public.client_updates(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_group_events_kind_chk
    CHECK (kind IN ('meeting', 'work_done', 'decision', 'report', 'issue')),
  CONSTRAINT client_group_events_status_chk
    CHECK (status IN ('open', 'in_card', 'covered', 'dropped')),
  CONSTRAINT client_group_events_summary_chk
    CHECK (char_length(btrim(summary)) BETWEEN 1 AND 1000),
  CONSTRAINT client_group_events_source_ref_chk
    CHECK (char_length(btrim(source_ref)) BETWEEN 1 AND 200)
);

COMMENT ON TABLE public.client_group_events IS
  'Events from a client''s WhatsApp groups, kept per client until they are written to the card or set aside; written by record_client_group_event.';

CREATE UNIQUE INDEX IF NOT EXISTS client_group_events_source_uq
  ON public.client_group_events (tenant_id, client_id, source_ref);

CREATE INDEX IF NOT EXISTS client_group_events_client_idx
  ON public.client_group_events (client_id, happened_at DESC);

CREATE INDEX IF NOT EXISTS client_group_events_card_entry_idx
  ON public.client_group_events (card_entry_id)
  WHERE card_entry_id IS NOT NULL;

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_client_group_events_updated_at ON public.client_group_events;
CREATE TRIGGER trg_client_group_events_updated_at
  BEFORE UPDATE ON public.client_group_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.client_group_events ENABLE ROW LEVEL SECURITY;

-- A member of the recording org reads the events of clients they can see
-- (the clients policies apply to the subquery).
DROP POLICY IF EXISTS client_group_events_select ON public.client_group_events;
CREATE POLICY client_group_events_select
  ON public.client_group_events
  FOR SELECT TO authenticated
  USING (
    public.user_is_tenant_member(tenant_id)
    AND EXISTS (
      SELECT 1
      FROM public.clients AS c
      WHERE c.id = client_group_events.client_id
    )
  );

REVOKE ALL ON TABLE public.client_group_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_group_events TO authenticated;
GRANT ALL ON public.client_group_events TO service_role;

-- Stores one event of a client the org may write, once per source_ref: a
-- repeated call returns the row it already made, unchanged.
CREATE OR REPLACE FUNCTION public.record_client_group_event(
  p_tenant uuid,
  p_client uuid,
  p_happened_at timestamptz,
  p_kind text,
  p_summary text,
  p_source_ref text
) RETURNS TABLE (event_id uuid, inserted boolean)
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF NOT coalesce(public.tenant_can_write_client(p_tenant, p_client), false) THEN
    RAISE EXCEPTION 'record_client_group_event: client % is not in tenant %', p_client, p_tenant
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.client_group_events AS e
    (tenant_id, client_id, happened_at, kind, summary, source_ref)
  VALUES
    (p_tenant, p_client, p_happened_at, p_kind, btrim(p_summary), btrim(p_source_ref))
  ON CONFLICT (tenant_id, client_id, source_ref) DO NOTHING
  RETURNING e.id INTO v_id;

  IF v_id IS NOT NULL THEN
    RETURN QUERY SELECT v_id, true;
    RETURN;
  END IF;

  RETURN QUERY
    SELECT e.id, false
    FROM public.client_group_events AS e
    WHERE e.tenant_id = p_tenant
      AND e.client_id = p_client
      AND e.source_ref = btrim(p_source_ref);
END;
$$;

REVOKE ALL ON FUNCTION public.record_client_group_event(uuid, uuid, timestamptz, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_client_group_event(uuid, uuid, timestamptz, text, text, text)
  TO service_role;

-- Closes the org's open events: in_card needs the entry that holds them, on
-- the same client and written by the same org. Returns how many it closed.
CREATE OR REPLACE FUNCTION public.close_client_group_events(
  p_tenant uuid,
  p_event_ids uuid[],
  p_status text,
  p_card_entry uuid DEFAULT NULL
) RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
AS $$
DECLARE
  v_rows integer;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('in_card', 'covered', 'dropped') THEN
    RAISE EXCEPTION 'close_client_group_events: status % does not close an event', p_status
      USING ERRCODE = '22023';
  END IF;
  IF p_status = 'in_card' AND p_card_entry IS NULL THEN
    RAISE EXCEPTION 'close_client_group_events: in_card needs the card entry'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.client_group_events AS e
  SET status = p_status, card_entry_id = p_card_entry
  WHERE e.tenant_id = p_tenant
    AND e.id = ANY (p_event_ids)
    AND e.status = 'open'
    AND (p_card_entry IS NULL OR EXISTS (
      SELECT 1
      FROM public.client_updates AS u
      WHERE u.id = p_card_entry
        AND u.client_id = e.client_id
        AND u.tenant_id = e.tenant_id));
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$$;

REVOKE ALL ON FUNCTION public.close_client_group_events(uuid, uuid[], text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_client_group_events(uuid, uuid[], text, uuid)
  TO service_role;
