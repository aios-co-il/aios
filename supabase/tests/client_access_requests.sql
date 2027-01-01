-- client_access_requests: who may ask, who reads and decides, and what approval opens.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_t_a uuid;
  v_t_b uuid;
  v_owner uuid := gen_random_uuid();
  v_other_owner uuid := gen_random_uuid();
  v_campaigner uuid := gen_random_uuid();
  v_no_card uuid := gen_random_uuid();
  v_card uuid;
  v_agency_a uuid;
  v_agency_b uuid;
  v_hidden uuid;
  v_second uuid;
  v_mine uuid;
  v_outcome text;
  v_ids uuid[];
  v_request uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA access A', 'qa-access-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA access B', 'qa-access-b-' || v_tag) RETURNING id INTO v_t_b;
  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA access campaigner', v_t_a) RETURNING id INTO v_card;
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-access-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_other_owner, v_campaigner, v_no_card]) AS u;
  INSERT INTO public.profiles (id, email)
  SELECT u, 'qa-access-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_other_owner, v_campaigner, v_no_card]) AS u
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner, 'owner'),
    (v_t_b, v_other_owner, 'owner'),
    (v_t_a, v_campaigner, 'campaigner'),
    (v_t_a, v_no_card, 'campaigner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_t_a),
    (v_other_owner, 'owner', v_t_b),
    (v_campaigner, 'campaigner', v_t_a),
    (v_no_card, 'campaigner', v_t_a)
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_t_a), (v_other_owner, v_t_b), (v_campaigner, v_t_a), (v_no_card, v_t_a);
  UPDATE public.profiles SET campaigner_id = v_card WHERE id = v_campaigner;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA access agency A', v_t_a) RETURNING id INTO v_agency_a;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA access agency B', v_t_b) RETURNING id INTO v_agency_b;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('Hidden', v_t_a, v_agency_a) RETURNING id INTO v_hidden;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('Second', v_t_a, v_agency_a) RETURNING id INTO v_second;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('Mine', v_t_a, v_agency_a) RETURNING id INTO v_mine;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_mine, v_card);
  INSERT INTO public.clients (name, tenant_id, agency_id) VALUES ('Elsewhere', v_t_b, v_agency_b);

  -- Who may ask, as the edge function (service role) does.
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  SET LOCAL ROLE service_role;
  SELECT outcome INTO v_outcome FROM public.request_client_access(v_t_a, v_no_card, 'hidden');
  IF v_outcome <> 'not_assignable' THEN RAISE EXCEPTION 'no card: %', v_outcome; END IF;
  SELECT outcome INTO v_outcome FROM public.request_client_access(v_t_b, v_campaigner, 'Elsewhere');
  IF v_outcome <> 'not_assignable' THEN RAISE EXCEPTION 'other organization: %', v_outcome; END IF;
  SELECT outcome INTO v_outcome FROM public.request_client_access(v_t_a, v_campaigner, 'Elsewhere');
  IF v_outcome <> 'no_match' THEN RAISE EXCEPTION 'another organization''s client: %', v_outcome; END IF;
  SELECT outcome INTO v_outcome FROM public.request_client_access(v_t_a, v_campaigner, 'mine');
  IF v_outcome <> 'no_match' THEN RAISE EXCEPTION 'a client they see: %', v_outcome; END IF;

  SELECT outcome, request_ids INTO v_outcome, v_ids
  FROM public.request_client_access(v_t_a, v_campaigner, ' hidden ');
  IF v_outcome <> 'sent' OR cardinality(v_ids) <> 1 THEN
    RAISE EXCEPTION 'first request: % %', v_outcome, v_ids;
  END IF;
  v_request := v_ids[1];
  SELECT outcome, request_ids INTO v_outcome, v_ids
  FROM public.request_client_access(v_t_a, v_campaigner, 'hidden');
  IF v_outcome <> 'already_pending' OR cardinality(v_ids) <> 0 THEN
    RAISE EXCEPTION 'repeated request: % %', v_outcome, v_ids;
  END IF;
  RESET ROLE;

  -- The requester reads no request, decides none and still sees no client.
  PERFORM pg_temp.qa_sign_in(v_campaigner);
  SET LOCAL ROLE authenticated;
  IF EXISTS (SELECT 1 FROM public.client_access_requests) THEN
    RAISE EXCEPTION 'the requester must not read the request';
  END IF;
  IF EXISTS (SELECT 1 FROM public.clients WHERE id = v_hidden) THEN
    RAISE EXCEPTION 'asking must not open the client';
  END IF;
  BEGIN
    PERFORM public.decide_client_access_request(v_request, true);
    RAISE EXCEPTION 'QA: the requester must not approve';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Neither does another organization's owner.
  PERFORM pg_temp.qa_sign_in(v_other_owner);
  SET LOCAL ROLE authenticated;
  IF EXISTS (SELECT 1 FROM public.client_access_requests) THEN
    RAISE EXCEPTION 'another organization read the request';
  END IF;
  BEGIN
    PERFORM public.decide_client_access_request(v_request, true);
    RAISE EXCEPTION 'QA: another organization must not approve';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- The owner reads and approves once.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  IF NOT EXISTS (
    SELECT 1 FROM public.client_access_requests WHERE id = v_request AND client_id = v_hidden
  ) THEN
    RAISE EXCEPTION 'the owner must read the request';
  END IF;
  IF NOT public.decide_client_access_request(v_request, true) THEN
    RAISE EXCEPTION 'the approval was not recorded';
  END IF;
  IF public.decide_client_access_request(v_request, false) THEN
    RAISE EXCEPTION 'a decided request was decided again';
  END IF;
  RESET ROLE;

  -- Approval opens that client alone.
  PERFORM pg_temp.qa_sign_in(v_campaigner);
  SET LOCAL ROLE authenticated;
  IF (SELECT array_agg(id ORDER BY name) FROM public.clients WHERE tenant_id = v_t_a)
    IS DISTINCT FROM ARRAY[v_hidden, v_mine] THEN
    RAISE EXCEPTION 'approval must open exactly the requested client';
  END IF;
  RESET ROLE;

  -- A rejection opens nothing.
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  SELECT request_ids INTO v_ids FROM public.request_client_access(v_t_a, v_campaigner, 'second');
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  PERFORM public.decide_client_access_request(v_ids[1], false);
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.client_team WHERE client_id = v_second) THEN
    RAISE EXCEPTION 'a rejection must not assign';
  END IF;

  -- At most 20 requests a day.
  INSERT INTO public.client_access_requests (tenant_id, client_id, campaigner_id, requested_name, status)
  SELECT v_t_a, v_second, v_card, 'x', 'rejected' FROM generate_series(1, 20);
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  SELECT outcome INTO v_outcome FROM public.request_client_access(v_t_a, v_campaigner, 'second');
  IF v_outcome <> 'too_many' THEN RAISE EXCEPTION 'daily limit: %', v_outcome; END IF;

  -- Browsers reach neither the recording function nor a direct write.
  IF has_function_privilege('authenticated', 'public.request_client_access(uuid, uuid, text, text, text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.client_access_card(uuid, uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.decide_client_access_request(uuid, boolean)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'public.client_access_requests', 'INSERT, UPDATE, DELETE')
    OR has_table_privilege('anon', 'public.client_access_requests', 'SELECT') THEN
    RAISE EXCEPTION 'a grant is too wide';
  END IF;
END;
$test$;

ROLLBACK;
