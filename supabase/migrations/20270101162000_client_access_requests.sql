-- A person who opens a client that already exists, and that they may not see,
-- asks to be assigned to it instead of opening it again.
--
-- request_client_access records the request and answers only whether it was
-- recorded: no name, id or agency of the client. The organization's owners read
-- the requests and decide_client_access_request, which only an admin of the
-- organization may call, adds the requester to the client's team.
--
-- Nobody gains access until an admin approves, and then only to that client.
-- No table that exists today changes its policies or grants.
-- Rollback: DROP the three functions and the table.

CREATE TABLE IF NOT EXISTS public.client_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  -- The requester's card, which approval adds to the client's team.
  campaigner_id uuid NOT NULL REFERENCES public.campaigners (id) ON DELETE CASCADE,
  -- The name the requester typed, the only one the answer to them may repeat.
  requested_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.client_access_requests IS
  'Requests to be assigned to a client that exists; only the organization''s admins read them, since a row names the client.';

-- One open request per person and client.
CREATE UNIQUE INDEX IF NOT EXISTS client_access_requests_pending_uq
  ON public.client_access_requests (tenant_id, client_id, campaigner_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS client_access_requests_campaigner_idx
  ON public.client_access_requests (tenant_id, campaigner_id, created_at);

ALTER TABLE public.client_access_requests ENABLE ROW LEVEL SECURITY;

-- Only an admin of the organization reads its requests; the requester does not.
DROP POLICY IF EXISTS client_access_requests_admin_read ON public.client_access_requests;
CREATE POLICY client_access_requests_admin_read
  ON public.client_access_requests
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id));

-- Writes go only through the functions below.
REVOKE ALL ON TABLE public.client_access_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_access_requests TO authenticated;
GRANT ALL ON public.client_access_requests TO service_role;

-- The user's campaigner card in the organization, when being on a client's team
-- lets them see it: a member with the campaigner role and an active card. Internal.
CREATE OR REPLACE FUNCTION public.client_access_card(p_tenant_id uuid, p_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.id
  FROM public.profiles AS p
  JOIN public.campaigners AS c
    ON c.id = p.campaigner_id AND c.tenant_id = p_tenant_id AND c.active
  JOIN public.tenant_users AS tu
    ON tu.user_id = p.id AND tu.tenant_id = p_tenant_id
  WHERE p.id = p_user_id
    AND EXISTS (
      SELECT 1
      FROM public.user_roles AS ur
      WHERE ur.user_id = p.id
        AND ur.role = 'campaigner'
        AND (ur.tenant_id = p_tenant_id OR (ur.tenant_id IS NULL AND tu.role = 'campaigner'))
    );
$$;

REVOKE ALL ON FUNCTION public.client_access_card(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Records a request for each similar client the user may not see. Service role
-- only: the caller passes the user it authenticated. outcome is one of:
--   sent             request_ids holds the new requests, for the message to the owners
--   already_pending  the same request is still open
--   no_match         no similar client is hidden from the user
--   not_assignable   the user has no campaigner card in the organization
--   too_many         20 requests in a day
CREATE OR REPLACE FUNCTION public.request_client_access(
  p_tenant_id uuid,
  p_user_id uuid,
  p_name text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL
) RETURNS TABLE (outcome text, request_ids uuid[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_card uuid := public.client_access_card(p_tenant_id, p_user_id);
  v_hidden uuid[];
  v_new uuid[];
BEGIN
  IF v_card IS NULL THEN
    RETURN QUERY SELECT 'not_assignable', ARRAY[]::uuid[];
    RETURN;
  END IF;

  SELECT array_agg(s.id) INTO v_hidden
  FROM public.find_similar_clients(p_tenant_id, p_name, p_phone, p_email) AS s
  WHERE NOT public.user_can_access_client(p_user_id, s.id);
  IF v_hidden IS NULL THEN
    RETURN QUERY SELECT 'no_match', ARRAY[]::uuid[];
    RETURN;
  END IF;

  IF (
    SELECT count(*) FROM public.client_access_requests AS r
    WHERE r.tenant_id = p_tenant_id
      AND r.campaigner_id = v_card
      AND r.created_at > now() - interval '1 day'
  ) >= 20 THEN
    RETURN QUERY SELECT 'too_many', ARRAY[]::uuid[];
    RETURN;
  END IF;

  WITH added AS (
    INSERT INTO public.client_access_requests (tenant_id, client_id, campaigner_id, requested_name)
    SELECT p_tenant_id, hidden.id, v_card, btrim(p_name)
    FROM unnest(v_hidden) AS hidden (id)
    ON CONFLICT (tenant_id, client_id, campaigner_id) WHERE status = 'pending' DO NOTHING
    RETURNING id
  )
  SELECT array_agg(added.id) INTO v_new FROM added;

  RETURN QUERY SELECT
    CASE WHEN v_new IS NULL THEN 'already_pending' ELSE 'sent' END,
    coalesce(v_new, ARRAY[]::uuid[]);
END;
$$;

REVOKE ALL ON FUNCTION public.request_client_access(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_client_access(uuid, uuid, text, text, text) TO service_role;

-- An admin of the organization approves or rejects a request. Approval adds the
-- requester to the client's team. False when the request was already decided.
CREATE OR REPLACE FUNCTION public.decide_client_access_request(p_request_id uuid, p_approve boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_request public.client_access_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_request
  FROM public.client_access_requests
  WHERE id = p_request_id
  FOR UPDATE;
  -- The same answer for no request and for another organization's.
  IF NOT FOUND OR auth.uid() IS NULL
    OR NOT coalesce(public.caller_is_tenant_admin(v_request.tenant_id), false) THEN
    RAISE EXCEPTION 'Not authorized to decide this request' USING ERRCODE = '42501';
  END IF;
  IF p_approve IS NULL THEN
    RAISE EXCEPTION 'A decision is required';
  END IF;
  IF v_request.status <> 'pending' THEN
    RETURN false;
  END IF;

  IF p_approve THEN
    -- The client or the card may have moved or closed since the request.
    IF NOT EXISTS (
      SELECT 1
      FROM public.clients AS cl
      JOIN public.campaigners AS ca ON ca.tenant_id = cl.tenant_id AND ca.active
      WHERE cl.id = v_request.client_id
        AND cl.tenant_id = v_request.tenant_id
        AND ca.id = v_request.campaigner_id
    ) THEN
      RAISE EXCEPTION 'The client or the requester is no longer active in this organization';
    END IF;

    INSERT INTO public.client_team (client_id, campaigner_id)
    SELECT v_request.client_id, v_request.campaigner_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.client_team AS ct
      WHERE ct.client_id = v_request.client_id AND ct.campaigner_id = v_request.campaigner_id
    );
  END IF;

  UPDATE public.client_access_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      decided_by = auth.uid(),
      decided_at = now()
  WHERE id = v_request.id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.decide_client_access_request(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decide_client_access_request(uuid, boolean) TO authenticated;
