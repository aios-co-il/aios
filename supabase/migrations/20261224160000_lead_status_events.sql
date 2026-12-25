-- Dated history of every change of a lead's pipeline stage (leads.status) and
-- response status (leads.response_status), so later work can tell how long a
-- lead has been where it is.
--
-- kind = 'created'   the value a new lead arrived with
--        'changed'   a change, with the value before it
--        'baseline'  the value an existing lead had when this history began, or
--                    when it moved to this tenant; changed_at is that moment,
--                    so the lead has held the value since then at least
--
-- The table is closed to signed-in users here; the read policy is its own PR.

CREATE TABLE public.lead_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads (id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  field text NOT NULL CHECK (field IN ('stage', 'response_status')),
  kind text NOT NULL CHECK (kind IN ('created', 'changed', 'baseline')),
  old_value text,
  new_value text,
  -- The names at the time: a stage or status can be renamed or deleted later.
  old_label text,
  new_label text,
  -- No foreign key: a missing user must never block a lead's status change.
  changed_by uuid,
  -- Not now(): two changes in one transaction keep their order.
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

COMMENT ON COLUMN public.lead_status_events.new_value IS
  'Stage key or response status key; null means the response status was cleared.';
COMMENT ON COLUMN public.lead_status_events.changed_by IS
  'The signed-in user who made the change; null for automations, integrations and migrations.';

CREATE INDEX lead_status_events_lead_field_changed_idx
  ON public.lead_status_events (lead_id, field, changed_at DESC);

-- Only the trigger below writes, as the function owner; service_role reads.
ALTER TABLE public.lead_status_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lead_status_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.lead_status_events TO service_role;

-- A response status as the history keeps it: empty and 'no_status' (the
-- "ללא סטטוס" choice) both mean none.
CREATE FUNCTION public.lead_response_status_value(p_status text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT NULLIF(NULLIF(btrim(p_status), ''), 'no_status');
$$;

REVOKE ALL ON FUNCTION public.lead_response_status_value(text) FROM PUBLIC, anon, authenticated;

-- The name a tenant gives a stage or response status key, null when it has none.
CREATE FUNCTION public.lead_status_label(p_tenant_id uuid, p_field text, p_key text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE p_field
    WHEN 'stage' THEN (
      SELECT max(s.label) FROM lead_pipeline_stages s
      WHERE s.tenant_id = p_tenant_id AND s.stage_key = p_key
    )
    WHEN 'response_status' THEN (
      SELECT max(s.label) FROM lead_statuses s
      WHERE s.tenant_id = p_tenant_id AND s.status_key = p_key
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.lead_status_label(uuid, text, text) FROM PUBLIC, anon, authenticated;

-- Writes one history row per field that a new lead has or an update changed,
-- under the lead's own tenant. A lead moved to another tenant starts over there:
-- the values it arrived with, and nothing of what the other tenant recorded.
CREATE FUNCTION public.leads_record_status_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_kind text;
  v_old_stage text;
  v_old_response text;
BEGIN
  IF NEW.tenant_id IS NULL THEN
    RAISE NOTICE 'leads_record_status_events: lead % has no tenant, no history row', NEW.id;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_kind := 'created';
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN
      v_kind := 'baseline';
    ELSE
      v_kind := 'changed';
      v_old_stage := OLD.status;
      v_old_response := lead_response_status_value(OLD.response_status);
    END IF;
  END IF;

  INSERT INTO lead_status_events
    (lead_id, tenant_id, field, kind, old_value, new_value, old_label, new_label, changed_by)
  SELECT
    NEW.id, NEW.tenant_id, v.field, v_kind, v.old_value, v.new_value,
    lead_status_label(NEW.tenant_id, v.field, v.old_value),
    lead_status_label(NEW.tenant_id, v.field, v.new_value),
    auth.uid()
  FROM (VALUES
    ('stage', v_old_stage, NEW.status),
    ('response_status', v_old_response, lead_response_status_value(NEW.response_status))
  ) AS v (field, old_value, new_value)
  WHERE v.new_value IS DISTINCT FROM v.old_value;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.leads_record_status_events() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER leads_record_status_events_on_insert
  AFTER INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.leads_record_status_events();

-- WHEN instead of UPDATE OF: a BEFORE trigger (leads_move_new_to_contacted) can
-- change the stage in an update that does not name the column.
CREATE TRIGGER leads_record_status_events_on_update
  AFTER UPDATE ON public.leads
  FOR EACH ROW
  WHEN (
    NEW.status IS DISTINCT FROM OLD.status
    OR NEW.response_status IS DISTINCT FROM OLD.response_status
    OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
  )
  EXECUTE FUNCTION public.leads_record_status_events();

-- Existing leads get their current values as the starting point. The past is
-- unknown and is not guessed. Creating the triggers locks out lead writes until
-- commit, so no change falls between them and these rows.
INSERT INTO public.lead_status_events
  (lead_id, tenant_id, field, kind, new_value, new_label)
SELECT l.id, l.tenant_id, 'stage', 'baseline', l.status, s.label
FROM public.leads l
LEFT JOIN public.lead_pipeline_stages s
  ON s.tenant_id = l.tenant_id AND s.stage_key = l.status
WHERE l.tenant_id IS NOT NULL;

INSERT INTO public.lead_status_events
  (lead_id, tenant_id, field, kind, new_value, new_label)
SELECT l.id, l.tenant_id, 'response_status', 'baseline', r.value, s.label
FROM public.leads l
CROSS JOIN LATERAL (
  SELECT public.lead_response_status_value(l.response_status) AS value
) r
LEFT JOIN public.lead_statuses s
  ON s.tenant_id = l.tenant_id AND s.status_key = r.value
WHERE l.tenant_id IS NOT NULL
  AND r.value IS NOT NULL;
