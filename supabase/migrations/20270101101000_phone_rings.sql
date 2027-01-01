-- Reminders that ring on the phone app (Lilo, Zumi), asked for from anywhere: WhatsApp, the AIOS
-- chat, a person's own Claude or the app. Until now a ringing reminder could only be set inside the
-- app and was known to that phone alone.
--
-- phone_reminders:            one ring, at a set time or at the time of a task (follows the task).
-- phone_meeting_rules:        "N minutes before every (Zoom) meeting". The phone applies it to the
--                             calendar on the phone itself, so AIOS reads no calendar for it.
-- phone_ring_devices:         the person's phones that fetch rings, and what each may do.
-- phone_rings_active(...):    the person's rings that are still ahead or missed by under 12 hours.
-- phone_ring_state(...):      rings, rules and phones, for Carmen's tools (service role only).
-- phone_ring_sync(...):       called by the app every few minutes: reports what rang, returns what to set.
--
-- Everything belongs to one person in one org: another member, an admin included, never reads or
-- rings it. Triggers fired: none. Existing rows: none touched.
-- Rollback: DROP the three functions and the three tables.

CREATE TABLE public.phone_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 300),
  -- A set time. Null: the task's own time, read again on every sync.
  ring_at timestamptz,
  task_id uuid REFERENCES public.tasks (id) ON DELETE CASCADE,
  -- How long before the task's time; only for a ring that follows its task.
  minutes_before integer NOT NULL DEFAULT 0 CHECK (minutes_before BETWEEN 0 AND 10080),
  -- A ReminderSound key of the app; null rings with the sound picked on the phone.
  sound text CHECK (sound ~ '^[a-z_]{1,40}$'),
  -- The time it last rang for, or was dismissed for, on a phone. A later time rings again.
  done_for timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT phone_reminders_time_chk CHECK (ring_at IS NOT NULL OR task_id IS NOT NULL),
  -- Leaving the org removes the person's rings.
  CONSTRAINT phone_reminders_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

-- The same ring is open once: a task's by its time, any other also by its words.
CREATE UNIQUE INDEX uq_phone_reminders_open
  ON public.phone_reminders (
    user_id, tenant_id, task_id, ring_at, minutes_before, (CASE WHEN task_id IS NULL THEN text END)
  ) NULLS NOT DISTINCT
  WHERE cancelled_at IS NULL;
CREATE INDEX idx_phone_reminders_task ON public.phone_reminders (task_id) WHERE task_id IS NOT NULL;

CREATE TABLE public.phone_meeting_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  minutes_before integer NOT NULL CHECK (minutes_before BETWEEN 0 AND 1440),
  -- all: every meeting with an hour; video: one with a video-call link; zoom: one with a Zoom link.
  meetings text NOT NULL DEFAULT 'all' CHECK (meetings IN ('all', 'video', 'zoom')),
  -- Only meetings whose title holds these words; empty: any title.
  title_contains text NOT NULL DEFAULT '' CHECK (char_length(title_contains) <= 100),
  sound text CHECK (sound ~ '^[a-z_]{1,40}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Asking again for the same rule changes its sound.
  CONSTRAINT phone_meeting_rules_uq UNIQUE (tenant_id, user_id, meetings, title_contains, minutes_before),
  CONSTRAINT phone_meeting_rules_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.phone_ring_devices (
  user_id uuid NOT NULL,
  device_id text NOT NULL CHECK (char_length(device_id) BETWEEN 8 AND 64),
  -- The org the app has open. An installed app is in one org at a time, so it is not in the key.
  tenant_id uuid NOT NULL,
  app text NOT NULL CHECK (char_length(app) <= 20),
  app_version text NOT NULL CHECK (char_length(app_version) <= 20),
  calendar_allowed boolean NOT NULL,
  sounds_allowed boolean NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id),
  CONSTRAINT phone_ring_devices_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

-- No policies: the app and Carmen's tools go only through the functions below.
ALTER TABLE public.phone_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_meeting_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_ring_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phone_reminders, public.phone_meeting_rules, public.phone_ring_devices
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.phone_reminders, public.phone_meeting_rules, public.phone_ring_devices
  TO service_role;

-- One person's rings in the orgs given: not cancelled, not done for their time, their task (if any)
-- still open in the same org, and due from 12 hours ago on. A task ring without a time has none yet.
CREATE FUNCTION public.phone_rings_active(p_user_id uuid, p_tenant_ids uuid[])
RETURNS TABLE (id uuid, tenant_id uuid, task_id uuid, text text, sound text, rings_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT r.id, r.tenant_id, r.task_id, r.text, r.sound, due.at
  FROM public.phone_reminders r
  LEFT JOIN public.tasks t ON t.id = r.task_id AND t.tenant_id = r.tenant_id
  CROSS JOIN LATERAL (
    -- Whole milliseconds, as the phone reports them back in p_done.
    SELECT date_trunc('milliseconds', COALESCE(
      r.ring_at,
      COALESCE(t.self_reminder_at, (t.due_date + t.due_time) AT TIME ZONE 'Asia/Jerusalem')
        - make_interval(mins => r.minutes_before)
    )) AS at
  ) due
  WHERE r.user_id = p_user_id
    AND r.tenant_id = ANY (p_tenant_ids)
    AND r.cancelled_at IS NULL
    AND (r.task_id IS NULL OR (t.id IS NOT NULL AND t.status <> 'done'::public.task_status))
    AND (due.at IS NULL OR due.at > now() - interval '12 hours')
    AND (r.done_for IS NULL OR due.at IS NULL OR due.at > r.done_for)
  ORDER BY due.at NULLS LAST, r.created_at;
$fn$;

REVOKE ALL ON FUNCTION public.phone_rings_active(uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_rings_active(uuid, uuid[]) TO service_role;

-- What Carmen's tools show one person: their rings and rules in this org, and their phones in any.
-- The phone that rings for this org comes first: the one with it open, as phone_ring_sync picks.
CREATE FUNCTION public.phone_ring_state(p_tenant_id uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT jsonb_build_object(
    'reminders', COALESCE((
      SELECT jsonb_agg(to_jsonb(a) - 'tenant_id' ORDER BY a.rings_at NULLS LAST)
      FROM public.phone_rings_active(p_user_id, ARRAY[p_tenant_id]) a
    ), '[]'::jsonb),
    'rules', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id, 'minutes_before', m.minutes_before, 'meetings', m.meetings,
        'title_contains', m.title_contains, 'sound', m.sound
      ) ORDER BY m.created_at)
      FROM public.phone_meeting_rules m
      WHERE m.tenant_id = p_tenant_id AND m.user_id = p_user_id
    ), '[]'::jsonb),
    'phones', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'app', d.app, 'app_version', d.app_version, 'calendar_allowed', d.calendar_allowed,
        'sounds_allowed', d.sounds_allowed, 'synced_at', d.synced_at
      ) ORDER BY
        (d.tenant_id = p_tenant_id AND d.synced_at > now() - interval '2 days') DESC,
        d.synced_at DESC)
      FROM public.phone_ring_devices d
      WHERE d.user_id = p_user_id AND d.synced_at > now() - interval '30 days'
    ), '[]'::jsonb)
  );
$fn$;

REVOKE ALL ON FUNCTION public.phone_ring_state(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_ring_state(uuid, uuid) TO service_role;

-- The signed-in person's phone, in the org its app has open (membership checked), reports itself
-- and what it finished (p_done: [{"id", "at"}], at = the ring's time in ms), and gets what to ring.
-- Rings of the person's other orgs come too, unless another of their phones or apps has that org
-- open, so one ring does not sound twice where both apps are installed.
CREATE FUNCTION public.phone_ring_sync(
  p_tenant_id uuid,
  p_device_id text,
  p_app text,
  p_app_version text,
  p_calendar_allowed boolean,
  p_sounds_allowed boolean,
  p_done jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_tenants uuid[];
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'phone_ring_sync: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF jsonb_typeof(p_done) IS DISTINCT FROM 'array' OR jsonb_array_length(p_done) > 200 THEN
    RAISE EXCEPTION 'phone_ring_sync: p_done must be a list of up to 200'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  INSERT INTO public.phone_ring_devices AS d
    (user_id, device_id, tenant_id, app, app_version, calendar_allowed, sounds_allowed)
  VALUES (v_user, p_device_id, p_tenant_id, p_app, p_app_version, p_calendar_allowed, p_sounds_allowed)
  ON CONFLICT (user_id, device_id) DO UPDATE
    SET tenant_id = EXCLUDED.tenant_id,
        app = EXCLUDED.app,
        app_version = EXCLUDED.app_version,
        calendar_allowed = EXCLUDED.calendar_allowed,
        sounds_allowed = EXCLUDED.sounds_allowed,
        synced_at = now();

  -- Only the person's own rings; a later time already reported stays.
  UPDATE public.phone_reminders r
  SET done_for = done.at
  FROM (
    SELECT x.id, to_timestamp(max(x.at) / 1000.0) AS at
    FROM jsonb_to_recordset(p_done) AS x(id uuid, at bigint)
    WHERE x.id IS NOT NULL AND x.at IS NOT NULL
    GROUP BY x.id
  ) done
  WHERE r.id = done.id
    AND r.user_id = v_user
    AND (r.done_for IS NULL OR r.done_for < done.at);

  SELECT array_agg(tu.tenant_id) INTO v_tenants
  FROM public.tenant_users tu
  WHERE tu.user_id = v_user
    AND (
      tu.tenant_id = p_tenant_id
      OR NOT EXISTS (
        SELECT 1 FROM public.phone_ring_devices o
        WHERE o.user_id = v_user
          AND o.device_id <> p_device_id
          AND o.tenant_id = tu.tenant_id
          AND o.synced_at > now() - interval '2 days'
      )
    );

  RETURN jsonb_build_object(
    'reminders', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id, 'text', a.text, 'sound', a.sound,
        'at', floor(extract(epoch FROM a.rings_at) * 1000)::bigint
      ))
      FROM (
        SELECT * FROM public.phone_rings_active(v_user, v_tenants) r
        WHERE r.rings_at < now() + interval '60 days'
        LIMIT 100
      ) a
    ), '[]'::jsonb),
    'rules', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id, 'minutes_before', m.minutes_before, 'meetings', m.meetings,
        'title_contains', m.title_contains, 'sound', m.sound
      ) ORDER BY m.created_at)
      FROM public.phone_meeting_rules m
      WHERE m.user_id = v_user AND m.tenant_id = ANY (v_tenants)
    ), '[]'::jsonb)
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.phone_ring_sync(uuid, text, text, text, boolean, boolean, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_ring_sync(uuid, text, text, text, boolean, boolean, jsonb)
  TO authenticated;
