-- Rings on the phone app (20270101101000): an ordinary member gets only their own reminders and
-- meeting rules, in each org they belong to; a task's ring follows the task; what rang or was
-- cancelled does not come back; two apps of one person do not both ring; another member, an admin,
-- an outsider and anon are kept out. Rolls back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- One sync of a phone, as the signed-in person.
CREATE FUNCTION pg_temp.qa_sync(p_user uuid, p_tenant uuid, p_device text, p_done jsonb DEFAULT '[]')
RETURNS jsonb
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_out jsonb;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  v_out := public.phone_ring_sync(p_tenant, p_device, 'zumi', '0.9.62', true, true, p_done);
  RESET ROLE;
  RETURN v_out;
END;
$fn$;

CREATE FUNCTION pg_temp.qa_texts(p_sync jsonb)
RETURNS text
LANGUAGE sql
AS $fn$
  SELECT COALESCE(string_agg(r ->> 'text', ',' ORDER BY r ->> 'text'), '')
  FROM jsonb_array_elements(p_sync -> 'reminders') r;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_org uuid;
  v_second uuid;
  v_agency uuid;
  v_task uuid;
  v_task_ring uuid;
  v_set_ring uuid;
  v_sync jsonb;
  v_at bigint;
  v_denied boolean;
  v_table text;
  v_role text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-rings-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_admin, v_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK rings org', 'qa-rings-a-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK rings second', 'qa-rings-b-' || v_tag) RETURNING id INTO v_second;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_member, 'campaigner'), (v_org, v_admin, 'owner'), (v_second, v_member, 'campaigner');

  INSERT INTO public.agencies (tenant_id, name) VALUES (v_org, 'QA agency') RETURNING id INTO v_agency;
  INSERT INTO public.tasks (tenant_id, agency_id, title, created_by, due_date, due_time)
  VALUES (v_org, v_agency, 'QA task', v_member,
    ((now() + interval '2 days') AT TIME ZONE 'Asia/Jerusalem')::date, '10:00')
  RETURNING id INTO v_task;
  INSERT INTO public.phone_reminders (tenant_id, user_id, text, task_id, minutes_before, sound)
  VALUES (v_org, v_member, 'task', v_task, 30, 'irish_dance') RETURNING id INTO v_task_ring;
  INSERT INTO public.phone_reminders (tenant_id, user_id, text, ring_at)
  VALUES (v_org, v_member, 'set', now() + interval '1 hour') RETURNING id INTO v_set_ring;
  INSERT INTO public.phone_reminders (tenant_id, user_id, text, ring_at) VALUES
    (v_org, v_member, 'missed', now() - interval '1 hour'),
    (v_org, v_member, 'old', now() - interval '13 hours'),
    (v_org, v_admin, 'admin', now() + interval '1 hour'),
    (v_second, v_member, 'second', now() + interval '1 hour');
  INSERT INTO public.phone_meeting_rules (tenant_id, user_id, minutes_before, meetings, sound) VALUES
    (v_org, v_member, 5, 'zoom', 'irish_whistle'), (v_org, v_admin, 9, 'all', NULL);

  -- The same open ring can't be added twice: by its words and time, or by its task.
  FOR i IN 1..2 LOOP
    v_denied := false;
    BEGIN
      INSERT INTO public.phone_reminders (tenant_id, user_id, text, ring_at, task_id, minutes_before)
      SELECT tenant_id, user_id, CASE WHEN task_id IS NULL THEN text ELSE 'other words' END,
        ring_at, task_id, minutes_before
      FROM public.phone_reminders WHERE id = (ARRAY[v_set_ring, v_task_ring])[i];
    EXCEPTION WHEN unique_violation THEN
      v_denied := true;
    END;
    ASSERT v_denied, 'a ring was added twice: ' || i;
  END LOOP;

  -- The member's phone: their own, of both their orgs; not the admin's and not an old one.
  v_sync := pg_temp.qa_sync(v_member, v_org, 'qa-device-1');
  ASSERT pg_temp.qa_texts(v_sync) = 'missed,second,set,task', 'own rings: ' || v_sync::text;
  ASSERT jsonb_array_length(v_sync -> 'rules') = 1
    AND v_sync #>> '{rules,0,sound}' = 'irish_whistle', 'own rules: ' || v_sync::text;
  ASSERT (SELECT (r ->> 'at')::bigint FROM jsonb_array_elements(v_sync -> 'reminders') r
          WHERE r ->> 'text' = 'task')
    = (SELECT extract(epoch FROM (due_date + time '09:30') AT TIME ZONE 'Asia/Jerusalem')::bigint * 1000
       FROM public.tasks WHERE id = v_task), 'task ring is 30 minutes before the task, Israel time';

  -- The task moves, then closes, then opens again.
  UPDATE public.tasks SET self_reminder_at = now() + interval '5 hours' WHERE id = v_task;
  SELECT (r ->> 'at')::bigint INTO v_at
  FROM jsonb_array_elements(pg_temp.qa_sync(v_member, v_org, 'qa-device-1') -> 'reminders') r
  WHERE r ->> 'text' = 'task';
  ASSERT v_at = floor(extract(epoch FROM now() + interval '270 minutes') * 1000)::bigint,
    'task ring follows the task';
  UPDATE public.tasks SET status = 'done' WHERE id = v_task;
  ASSERT pg_temp.qa_texts(pg_temp.qa_sync(v_member, v_org, 'qa-device-1')) = 'missed,second,set',
    'a closed task does not ring';
  UPDATE public.tasks SET status = 'open' WHERE id = v_task;

  -- What rang does not come back, until its task gets a later time.
  v_sync := pg_temp.qa_sync(v_member, v_org, 'qa-device-1',
    jsonb_build_array(jsonb_build_object('id', v_task_ring, 'at', v_at)));
  ASSERT pg_temp.qa_texts(v_sync) = 'missed,second,set', 'rang: ' || v_sync::text;
  UPDATE public.tasks SET self_reminder_at = now() + interval '9 hours' WHERE id = v_task;
  ASSERT pg_temp.qa_texts(pg_temp.qa_sync(v_member, v_org, 'qa-device-1')) = 'missed,second,set,task',
    'a later time rings again';

  -- Someone else can't report the member's ring as done.
  PERFORM pg_temp.qa_sync(v_admin, v_org, 'qa-device-9',
    jsonb_build_array(jsonb_build_object('id', v_set_ring, 'at', 4102444800000)));
  ASSERT (SELECT done_for IS NULL FROM public.phone_reminders WHERE id = v_set_ring),
    'another member marked a ring done';

  -- A second app open on the other org takes that org's rings.
  ASSERT pg_temp.qa_texts(pg_temp.qa_sync(v_member, v_second, 'qa-device-2')) = 'second',
    'second app';
  ASSERT pg_temp.qa_texts(pg_temp.qa_sync(v_member, v_org, 'qa-device-1')) = 'missed,set,task',
    'first app leaves them';

  UPDATE public.phone_reminders SET cancelled_at = now() WHERE id = v_set_ring;
  ASSERT pg_temp.qa_texts(pg_temp.qa_sync(v_member, v_org, 'qa-device-1')) = 'missed,task', 'cancelled';

  -- The tools' view: this org only, this person only.
  v_sync := public.phone_ring_state(v_org, v_member);
  ASSERT pg_temp.qa_texts(v_sync) = 'missed,task'
    AND jsonb_array_length(v_sync -> 'rules') = 1
    AND jsonb_array_length(v_sync -> 'phones') = 2, 'state: ' || v_sync::text;
  -- The phone with this org open speaks for it, also when another one synced later.
  UPDATE public.phone_ring_devices SET app = 'lilo', synced_at = now() - interval '1 hour'
  WHERE user_id = v_member AND device_id = 'qa-device-1';
  ASSERT public.phone_ring_state(v_org, v_member) #>> '{phones,0,app}' = 'lilo', 'phone of this org';

  -- An outsider's phone is refused, also for an org the member is in.
  v_denied := false;
  BEGIN
    PERFORM pg_temp.qa_sync(v_outsider, v_org, 'qa-device-3');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  ASSERT v_denied, 'outsider synced';
  RESET ROLE;

  -- No client role reads the tables or calls the server-only functions.
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_table IN ARRAY ARRAY['phone_reminders', 'phone_meeting_rules', 'phone_ring_devices'] LOOP
      ASSERT NOT has_table_privilege(v_role, 'public.' || v_table, 'SELECT,INSERT,UPDATE,DELETE'),
        v_role || ' has access to ' || v_table;
    END LOOP;
    ASSERT NOT has_function_privilege(v_role, 'public.phone_ring_state(uuid,uuid)', 'EXECUTE'), v_role;
    ASSERT NOT has_function_privilege(v_role, 'public.phone_rings_active(uuid,uuid[])', 'EXECUTE'), v_role;
  END LOOP;
  ASSERT NOT has_function_privilege('anon',
    'public.phone_ring_sync(uuid,text,text,text,boolean,boolean,jsonb)', 'EXECUTE'), 'anon sync';

  -- Leaving the org takes the rings, the rules and the phone with it.
  DELETE FROM public.tenant_users WHERE tenant_id = v_org AND user_id = v_member;
  ASSERT NOT EXISTS (SELECT 1 FROM public.phone_reminders WHERE tenant_id = v_org AND user_id = v_member)
    AND NOT EXISTS (SELECT 1 FROM public.phone_meeting_rules WHERE tenant_id = v_org AND user_id = v_member)
    AND NOT EXISTS (SELECT 1 FROM public.phone_ring_devices WHERE tenant_id = v_org AND user_id = v_member),
    'rings left behind';
END;
$test$;

ROLLBACK;
