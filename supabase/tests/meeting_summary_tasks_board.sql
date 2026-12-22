-- Summary tasks reach public.tasks once, silently, and keep board edits; synthetic rows only, every write rolls back.
BEGIN;
CREATE TEMP TABLE board_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid; other_tenant uuid; agency uuid; other_agency uuid; client uuid; member uuid;
  rec uuid; late uuid; person uuid; touched int; task public.tasks;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK board', 'qa-board-' || gen_random_uuid()) RETURNING id INTO tenant;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK board other', 'qa-board-' || gen_random_uuid()) RETURNING id INTO other_tenant;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA agency', tenant) RETURNING id INTO agency;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA agency 2', tenant) RETURNING id INTO other_agency;
  INSERT INTO public.clients (name, agency_id, tenant_id)
    VALUES ('QA client', other_agency, tenant) RETURNING id INTO client;
  INSERT INTO public.campaigners (tenant_id, full_name, email)
    VALUES (tenant, 'דני קמפיינר', 'danny@qa.test') RETURNING id INTO member;
  INSERT INTO public.campaigners (tenant_id, full_name, email)
    VALUES (other_tenant, 'שרה אחרת', 'sara@qa.test');

  PERFORM vault.create_secret('https://qa-board.example.test/', 'project_url')
    WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url');
  PERFORM vault.create_secret('qa-board-key', 'task_worker_anon_key')
    WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'task_worker_anon_key');

  -- The same title twice must not fail the summary save.
  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, agency_id, summary_tasks)
    VALUES (tenant, 'qa-board', agency,
      '[{"title":"הצעה","owner":"דני קמפיינר","due_date":"2026-12-20"},
        {"title":"הצעה","owner":"מישהו"},
        {"title":"חומרים","owner":"שרה אחרת","due_text":"השבוע"},
        {"title":"ישנה"},{"title":"נערכה"},{"title":"תוזמנה"}]'::jsonb)
    RETURNING id INTO rec;

  SELECT * INTO task FROM public.tasks WHERE tenant_id = tenant AND title = 'הצעה';
  INSERT INTO board_results VALUES
    ('one board task per summary task', (SELECT count(*) = 5 FROM public.tasks WHERE tenant_id = tenant)),
    ('owner matched by full name', task.campaigner_id = member),
    ('agency and due date copied', task.agency_id = agency AND task.due_date = '2026-12-20'),
    ('no giver and no pending notification', task.created_by IS NULL
      AND task.assignment_notification_sent_at IS NOT NULL
      AND task.high_priority_reminder_sent_at IS NOT NULL AND task.overdue_notified_at IS NOT NULL);
  INSERT INTO board_results SELECT 'another tenant''s member is never assigned; the name stays in the note',
    campaigner_id IS NULL AND notes LIKE '%שרה אחרת%השבוע%'
    FROM public.tasks WHERE tenant_id = tenant AND title = 'חומרים';

  UPDATE public.zoom_recordings SET client_id = client WHERE id = rec;
  INSERT INTO board_results SELECT 'a client set later reaches the board with its agency',
    bool_and(t.client_id = client AND t.agency_id = other_agency) FROM public.tasks t WHERE tenant_id = tenant;

  -- Board edits, then a re-summary.
  UPDATE public.tasks SET priority = 9 WHERE tenant_id = tenant AND title = 'נערכה';
  UPDATE public.tasks SET due_time = '10:00', duration_minutes = 60 WHERE tenant_id = tenant AND title = 'תוזמנה';
  UPDATE public.tasks SET status = 'done' WHERE id = task.id;
  INSERT INTO board_results SELECT 'done on the board marks the meeting task done', done_at IS NOT NULL
    FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = 'הצעה';
  UPDATE public.zoom_recordings
     SET summary_tasks = '[{"title":"הצעה","owner":"דני קמפיינר","due_date":"2026-12-27"},{"title":"חדשה"}]'::jsonb
   WHERE id = rec;
  INSERT INTO board_results SELECT 'a re-summary refreshes the date and keeps done',
    status = 'done' AND due_date = '2026-12-27' FROM public.tasks WHERE id = task.id;
  INSERT INTO board_results VALUES
    ('a re-summary drops untouched stale tasks and keeps edited ones',
      (SELECT array_agg(title ORDER BY title) = ARRAY['הצעה', 'חדשה', 'נערכה', 'תוזמנה']
         FROM public.tasks WHERE tenant_id = tenant)),
    ('the meeting list matches the board',
      (SELECT array_agg(title ORDER BY title) = ARRAY['הצעה', 'חדשה', 'נערכה', 'תוזמנה']
         FROM public.meeting_summary_tasks WHERE recording_id = rec));
  UPDATE public.zoom_recordings SET summary_tasks = '[]'::jsonb WHERE id = rec;
  UPDATE public.zoom_recordings SET summary_tasks = NULL WHERE id = rec;
  INSERT INTO board_results SELECT 'an empty or missing list drops nothing', count(*) = 4
    FROM public.tasks WHERE tenant_id = tenant;

  -- The owner changes: an automatic assignee follows it, one chosen on the board stays.
  UPDATE public.meeting_summary_tasks SET owner = 'לא מוכר' WHERE recording_id = rec AND title = 'הצעה';
  INSERT INTO board_results SELECT 'an unknown new owner clears the automatic assignee', campaigner_id IS NULL
    FROM public.tasks WHERE id = task.id;
  UPDATE public.tasks SET campaigner_id = member WHERE tenant_id = tenant AND title = 'חדשה';
  UPDATE public.meeting_summary_tasks SET owner = 'לא מוכר' WHERE recording_id = rec AND title = 'חדשה';
  INSERT INTO board_results SELECT 'an assignee chosen on the board stays', campaigner_id = member
    FROM public.tasks WHERE tenant_id = tenant AND title = 'חדשה';

  -- A signed-in user cannot tie a board task to a meeting task, nor rewrite the board from one.
  INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), 'qa-board@qa.test') RETURNING id INTO person;
  INSERT INTO public.tenant_users (tenant_id, user_id) VALUES (tenant, person);
  INSERT INTO public.user_roles (tenant_id, user_id, role) VALUES (tenant, person, 'owner') ON CONFLICT DO NOTHING;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.tasks SET meeting_summary_task_id = NULL WHERE id = task.id;
  GET DIAGNOSTICS touched = ROW_COUNT;
  INSERT INTO public.tasks (tenant_id, agency_id, title, meeting_summary_task_id)
    VALUES (tenant, agency, 'מזויפת', task.meeting_summary_task_id);
  UPDATE public.meeting_summary_tasks SET title = 'שם אחר', done_at = NULL WHERE id = task.meeting_summary_task_id;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO board_results VALUES
    ('a user keeps the link and cannot forge one', touched = 1
      AND (SELECT meeting_summary_task_id IS NOT NULL FROM public.tasks WHERE id = task.id)
      AND (SELECT meeting_summary_task_id IS NULL FROM public.tasks WHERE tenant_id = tenant AND title = 'מזויפת')),
    ('a user''s edit of a meeting task moves only the done mark',
      (SELECT title = 'הצעה' AND status = 'open' FROM public.tasks WHERE id = task.id));

  -- No agency at first: the task waits, and reaches the board with the client.
  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, summary_tasks)
    VALUES (tenant, 'qa-board-late', '[{"title":"ממתינה"}]'::jsonb) RETURNING id INTO late;
  INSERT INTO board_results SELECT 'a task with no agency waits off the board', count(*) = 0
    FROM public.tasks WHERE tenant_id = tenant AND title = 'ממתינה';
  UPDATE public.zoom_recordings SET client_id = client WHERE id = late;
  INSERT INTO board_results SELECT 'and is added once its recording has a client', count(*) = 1
    FROM public.tasks WHERE tenant_id = tenant AND title = 'ממתינה' AND agency_id = other_agency;

  UPDATE public.meeting_summary_tasks SET done_at = now() WHERE recording_id = rec AND title = 'חדשה';
  INSERT INTO board_results SELECT 'done on the share page closes the board task', status = 'done'
    FROM public.tasks WHERE tenant_id = tenant AND title = 'חדשה';
  INSERT INTO public.meeting_summary_tasks (tenant_id, recording_id, title, source)
    VALUES (tenant, rec, 'מקישור', 'link');
  INSERT INTO board_results SELECT 'a link task stays off the board', count(*) = 0
    FROM public.tasks WHERE tenant_id = tenant AND title = 'מקישור';

  -- A board row pointing at another tenant's meeting task changes nothing there.
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA other', other_tenant) RETURNING id INTO other_agency;
  INSERT INTO public.tasks (tenant_id, agency_id, title, meeting_summary_task_id)
    SELECT other_tenant, other_agency, 'זרה', id FROM public.meeting_summary_tasks
     WHERE recording_id = rec AND title = 'נערכה';
  UPDATE public.tasks SET status = 'done' WHERE tenant_id = other_tenant AND title = 'זרה';
  INSERT INTO board_results SELECT 'another tenant''s task cannot close a meeting task', done_at IS NULL
    FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = 'נערכה';
END;
$test$;

INSERT INTO board_results
  SELECT 'signed-in users cannot call ' || p.oid::regprocedure,
         NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
     AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND (p.proname LIKE '%meeting\_summary\_task%');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM board_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Meeting summary board tasks failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM board_results r WHERE passed IS NOT TRUE);
END IF; END $$;
SELECT * FROM board_results;
ROLLBACK;
