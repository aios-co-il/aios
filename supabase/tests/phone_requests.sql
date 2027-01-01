-- Actions waiting on a phone (20270101163000): a request reaches only the person who asked, only on
-- a phone that can run it, and runs once; another member, an admin, an outsider and anon are kept
-- out; what expired is gone. Rolls back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- The app's round on one phone, as the signed-in person: the ring sync, then the requests.
CREATE FUNCTION pg_temp.qa_open(p_user uuid, p_tenant uuid, p_device text, p_tools text[])
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_out jsonb;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  PERFORM public.phone_ring_sync(p_tenant, p_device, 'zumi', '0.9.70', true, true);
  v_out := public.phone_requests_open(p_tenant, p_device, p_tools);
  RESET ROLE;
  RETURN (SELECT COALESCE(string_agg(r ->> 'tool', ',' ORDER BY r ->> 'tool'), '')
          FROM jsonb_array_elements(v_out -> 'requests') r);
END;
$fn$;

CREATE FUNCTION pg_temp.qa_take(p_user uuid, p_id uuid, p_device text)
RETURNS jsonb
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_out jsonb;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  v_out := public.phone_request_take(p_id, p_device);
  RESET ROLE;
  RETURN v_out;
END;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_org uuid;
  v_second uuid;
  v_app uuid;
  v_tidy uuid;
  v_out jsonb;
  v_denied boolean;
  v_role text;
  v_all text[] := ARRAY['open_app', 'tidy_phone:contacts'];
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-requests-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_admin, v_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK requests org', 'qa-req-a-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK requests second', 'qa-req-b-' || v_tag) RETURNING id INTO v_second;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_member, 'campaigner'), (v_org, v_admin, 'owner'), (v_second, v_member, 'campaigner');

  -- No phone, then a phone whose app can't run requests yet: nothing is saved.
  ASSERT public.phone_request_add(v_org, v_member, 'open_app', '{"app_name":"Waze"}', 'open_app')
    = '{"status":"no_phone"}', 'no phone';
  ASSERT pg_temp.qa_open(v_member, v_org, 'qa-device-1', '{}') = '', 'nothing waits';
  ASSERT public.phone_request_add(v_org, v_member, 'open_app', '{"app_name":"Waze"}', 'open_app')
    = '{"status":"unsupported"}', 'old app';
  ASSERT NOT EXISTS (SELECT 1 FROM public.phone_requests WHERE user_id = v_member), 'saved anyway';

  PERFORM pg_temp.qa_open(v_member, v_org, 'qa-device-1', v_all);
  PERFORM pg_temp.qa_open(v_admin, v_org, 'qa-device-9', v_all);
  v_out := public.phone_request_add(v_org, v_member, 'open_app', '{"app_name":"Waze"}', 'open_app');
  ASSERT v_out ->> 'status' = 'added' AND v_out ->> 'app' = 'zumi', 'added: ' || v_out::text;
  v_app := (v_out ->> 'id')::uuid;
  -- Asking twice keeps one.
  ASSERT (public.phone_request_add(v_org, v_member, 'open_app', '{"app_name":"Waze"}', 'open_app')
    ->> 'id')::uuid = v_app, 'asked twice';
  v_tidy := (public.phone_request_add(
    v_second, v_member, 'tidy_phone', '{"what":"contacts"}', 'tidy_phone:contacts') ->> 'id')::uuid;
  -- A kind the phone did not report is refused though it reports another kind of the same tool.
  ASSERT public.phone_request_add(
    v_org, v_member, 'tidy_phone', '{"what":"files"}', 'tidy_phone:files') ->> 'status'
    = 'unsupported', 'another kind';

  -- Theirs, from both orgs; never a colleague's, and only what this phone can run.
  ASSERT pg_temp.qa_open(v_member, v_org, 'qa-device-1', v_all) = 'open_app,tidy_phone', 'own';
  ASSERT pg_temp.qa_open(v_admin, v_org, 'qa-device-9', v_all) = '', 'an admin sees it';
  ASSERT pg_temp.qa_open(v_member, v_org, 'qa-device-2', ARRAY['open_app']) = 'open_app', 'older app';

  -- Taking: not by someone else, not by a phone that can't run it, and once.
  ASSERT pg_temp.qa_take(v_admin, v_app, 'qa-device-9') = '{"status":"gone"}', 'an admin took it';
  ASSERT pg_temp.qa_take(v_outsider, v_app, 'qa-device-1') = '{"status":"gone"}', 'outsider took it';
  ASSERT pg_temp.qa_take(v_member, v_tidy, 'qa-device-2') = '{"status":"unsupported"}', 'older app took it';
  ASSERT pg_temp.qa_take(v_member, v_tidy, 'qa-device-9') = '{"status":"unsupported"}',
    'another person''s device counted';
  ASSERT pg_temp.qa_take(v_member, v_app, 'qa-device-1')
    = '{"status":"taken","tool":"open_app","arguments":{"app_name":"Waze"}}', 'taken';
  ASSERT pg_temp.qa_take(v_member, v_app, 'qa-device-1') = '{"status":"gone"}', 'taken twice';
  -- Once it ran, the same words are a new request.
  ASSERT (public.phone_request_add(v_org, v_member, 'open_app', '{"app_name":"Waze"}', 'open_app')
    ->> 'id')::uuid <> v_app, 'asked again';

  -- An hour later it is gone.
  UPDATE public.phone_requests SET expires_at = now() - interval '1 second' WHERE id = v_tidy;
  ASSERT pg_temp.qa_open(v_member, v_org, 'qa-device-1', v_all) = 'open_app', 'expired shown';
  ASSERT pg_temp.qa_take(v_member, v_tidy, 'qa-device-1') = '{"status":"gone"}', 'expired taken';

  -- An outsider's phone is refused.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  v_denied := false;
  BEGIN
    PERFORM public.phone_requests_open(v_org, 'qa-device-3', v_all);
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  RESET ROLE;
  ASSERT v_denied, 'outsider opened';

  -- Nobody can be given a request in an org they are not in.
  v_denied := false;
  INSERT INTO public.phone_ring_devices
    (user_id, device_id, tenant_id, app, app_version, calendar_allowed, sounds_allowed, request_tools)
  VALUES (v_admin, 'qa-device-8', v_org, 'lilo', '1', true, true, v_all);
  BEGIN
    PERFORM public.phone_request_add(v_second, v_admin, 'open_app', '{}', 'open_app');
  EXCEPTION WHEN foreign_key_violation THEN
    v_denied := true;
  END;
  ASSERT v_denied, 'a request outside the org';

  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    ASSERT NOT has_table_privilege(v_role, 'public.phone_requests', 'SELECT,INSERT,UPDATE,DELETE'), v_role;
    ASSERT NOT has_function_privilege(
      v_role, 'public.phone_request_add(uuid,uuid,text,jsonb,text)', 'EXECUTE'), v_role;
  END LOOP;
  ASSERT NOT has_function_privilege('anon', 'public.phone_requests_open(uuid,text,text[])', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.phone_request_take(uuid,text)', 'EXECUTE'), 'anon';

  -- Leaving the org takes the requests with it.
  DELETE FROM public.tenant_users WHERE tenant_id = v_org AND user_id = v_member;
  ASSERT NOT EXISTS (SELECT 1 FROM public.phone_requests WHERE tenant_id = v_org AND user_id = v_member),
    'requests left behind';
END;
$test$;

ROLLBACK;
