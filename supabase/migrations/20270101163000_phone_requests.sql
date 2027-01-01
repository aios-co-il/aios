-- Actions on a person's own phone (open an app, control the music, turn on GPS, tidy contacts or
-- photos), asked of Lilo or Zumi from anywhere: WhatsApp, a person's own Claude or the AIOS chat.
-- Until now they could be asked for only inside the phone app.
--
-- phone_requests:                       one action waiting on the person's phone, for an hour.
-- phone_ring_devices.request_tools:     what each phone can run from a request, as the app reports.
-- phone_request_add(...):               saves a request, for Carmen's tools (service role only).
-- phone_requests_open(...):             the app reports what it can run, and gets what is waiting.
-- phone_request_take(...):              the app takes one request, after the person's tap.
--
-- A request belongs to one person in one org and runs once: another member, an admin included,
-- never sees or takes it. Nothing here runs an action; the phone does, after the person's tap.
-- Triggers fired: none. Existing rows: phone_ring_devices get an empty request_tools.
-- Rollback: DROP the three functions, the table and the column.

CREATE TABLE public.phone_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  -- The app's own tool and its arguments (PhoneActions.kt).
  tool text NOT NULL CHECK (tool ~ '^[a-z_]{1,40}$'),
  arguments jsonb NOT NULL
    CHECK (jsonb_typeof(arguments) = 'object' AND pg_column_size(arguments) <= 2000),
  -- The entry of request_tools a phone must report to run it: the tool, or tool:kind.
  needs text NOT NULL CHECK (needs ~ '^[a-z_]{1,40}(:[a-z_]{1,40})?$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '1 hour',
  taken_at timestamptz,
  -- Leaving the org removes the person's requests.
  CONSTRAINT phone_requests_member_fk FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.tenant_users (tenant_id, user_id) ON DELETE CASCADE
);

-- Asking again for what still waits renews it instead of adding a second one.
CREATE UNIQUE INDEX uq_phone_requests_waiting
  ON public.phone_requests (tenant_id, user_id, tool, arguments)
  WHERE taken_at IS NULL;

ALTER TABLE public.phone_ring_devices
  ADD COLUMN request_tools text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(request_tools) <= 50);

-- No policies: the app and Carmen's tools go only through the functions below.
ALTER TABLE public.phone_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phone_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.phone_requests TO service_role;

-- Saves one request for a member, if a phone of theirs seen in the last 30 days can run it.
-- Answers {status: added, id, app, synced_at}, or {status: no_phone | unsupported} and saves nothing.
CREATE FUNCTION public.phone_request_add(
  p_tenant_id uuid,
  p_user_id uuid,
  p_tool text,
  p_arguments jsonb,
  p_needs text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone public.phone_ring_devices;
  v_id uuid;
BEGIN
  SELECT d.* INTO v_phone
  FROM public.phone_ring_devices d
  WHERE d.user_id = p_user_id AND d.synced_at > now() - interval '30 days'
  ORDER BY (p_needs = ANY (d.request_tools)) DESC, d.synced_at DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'no_phone');
  END IF;
  IF NOT p_needs = ANY (v_phone.request_tools) THEN
    RETURN jsonb_build_object('status', 'unsupported');
  END IF;

  -- What was asked is not kept once it is over.
  DELETE FROM public.phone_requests r
  WHERE r.tenant_id = p_tenant_id AND r.user_id = p_user_id AND r.expires_at < now();

  INSERT INTO public.phone_requests (tenant_id, user_id, tool, arguments, needs)
  VALUES (p_tenant_id, p_user_id, p_tool, p_arguments, p_needs)
  ON CONFLICT (tenant_id, user_id, tool, arguments) WHERE taken_at IS NULL
    DO UPDATE SET expires_at = EXCLUDED.expires_at, created_at = now()
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'status', 'added', 'id', v_id, 'app', v_phone.app, 'synced_at', v_phone.synced_at
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.phone_request_add(uuid, uuid, text, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_request_add(uuid, uuid, text, jsonb, text) TO service_role;

-- The signed-in person's phone, in the org its app has open (membership checked), says what it can
-- run (p_tools) and gets the person's own waiting requests that it can run, in any of their orgs.
CREATE FUNCTION public.phone_requests_open(p_tenant_id uuid, p_device_id text, p_tools text[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'phone_requests_open: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- The row itself comes from phone_ring_sync, which the app calls first.
  UPDATE public.phone_ring_devices d
  SET request_tools = COALESCE(p_tools, '{}')
  WHERE d.user_id = v_user AND d.device_id = p_device_id AND d.tenant_id = p_tenant_id
    AND d.request_tools IS DISTINCT FROM COALESCE(p_tools, '{}');

  RETURN jsonb_build_object('requests', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', r.id, 'tool', r.tool, 'arguments', r.arguments,
      'asked_at', floor(extract(epoch FROM r.created_at) * 1000)::bigint,
      'expires_at', floor(extract(epoch FROM r.expires_at) * 1000)::bigint
    ) ORDER BY r.created_at DESC)
    FROM public.phone_requests r
    WHERE r.user_id = v_user
      AND r.taken_at IS NULL
      AND r.expires_at > now()
      AND r.needs = ANY (p_tools)
  ), '[]'::jsonb));
END;
$fn$;

REVOKE ALL ON FUNCTION public.phone_requests_open(uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_requests_open(uuid, text, text[]) TO authenticated;

-- The signed-in person tapped "run" on one of their phones: hands the request over once.
-- {status: taken, tool, arguments}; unsupported when this phone can't run it (it stays waiting);
-- gone when it was used, expired, or is not the caller's, without telling which.
CREATE FUNCTION public.phone_request_take(p_id uuid, p_device_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_request public.phone_requests;
BEGIN
  SELECT r.* INTO v_request
  FROM public.phone_requests r
  WHERE r.id = p_id AND r.user_id = v_user AND r.taken_at IS NULL AND r.expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'gone');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.phone_ring_devices d
    WHERE d.user_id = v_user AND d.device_id = p_device_id
      AND v_request.needs = ANY (d.request_tools)
  ) THEN
    RETURN jsonb_build_object('status', 'unsupported');
  END IF;

  UPDATE public.phone_requests r SET taken_at = now() WHERE r.id = v_request.id;
  RETURN jsonb_build_object(
    'status', 'taken', 'tool', v_request.tool, 'arguments', v_request.arguments
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.phone_request_take(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_request_take(uuid, text) TO authenticated;
