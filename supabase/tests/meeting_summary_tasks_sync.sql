-- Meeting summary tasks follow the recording's summary_tasks and client; synthetic rows only, every write rolls back.
BEGIN;
CREATE TEMP TABLE meeting_task_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid; other_tenant uuid; rec uuid; task_count int; done_title text; refused boolean;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK meeting tasks', 'qa-meeting-tasks-' || gen_random_uuid()) RETURNING id INTO tenant;

  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, summary_tasks)
    VALUES (tenant, 'qa-meeting', '[{"title":"לשלוח הצעה","owner":"דני","due_date":"2026-12-16"},{"title":"  "}]'::jsonb)
    RETURNING id INTO rec;
  SELECT count(*) INTO task_count FROM public.meeting_summary_tasks WHERE recording_id = rec;
  INSERT INTO meeting_task_results VALUES ('insert copies titled tasks only', task_count = 1);

  UPDATE public.meeting_summary_tasks SET done_at = now() WHERE recording_id = rec RETURNING title INTO done_title;
  UPDATE public.zoom_recordings
     SET summary_tasks = '[{"title":"לשלוח הצעה"},{"title":"לבדוק מלאי","due_date":"השבוע"}]'::jsonb
   WHERE id = rec;
  SELECT count(*) INTO task_count FROM public.meeting_summary_tasks WHERE recording_id = rec;
  INSERT INTO meeting_task_results VALUES ('re-summary adds only new titles', task_count = 2);
  INSERT INTO meeting_task_results SELECT 're-summary keeps the done mark',
    done_at IS NOT NULL FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = done_title;
  INSERT INTO meeting_task_results SELECT 'a due date that is not ISO is dropped',
    due_date IS NULL FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = 'לבדוק מלאי';

  UPDATE public.zoom_recordings
     SET summary_tasks = '[{"title":"לשלוח הצעה","owner":"שרה","due_date":"2026-12-25"}]'::jsonb
   WHERE id = rec;
  INSERT INTO meeting_task_results SELECT 're-summary refreshes owner and due on same title',
    owner = 'שרה' AND due_date = '2026-12-25'::date
    FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = 'לשלוח הצעה';

  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK meeting tasks other', 'qa-meeting-tasks-' || gen_random_uuid()) RETURNING id INTO other_tenant;
  refused := false;
  BEGIN
    INSERT INTO public.meeting_summary_shares (tenant_id, recording_id) VALUES (other_tenant, rec);
  EXCEPTION WHEN foreign_key_violation THEN refused := true;
  END;
  INSERT INTO meeting_task_results VALUES ('a share cannot point at another tenant''s recording', refused);

  INSERT INTO public.meeting_summary_tasks (tenant_id, recording_id, title, source)
    SELECT tenant, rec, 'link task ' || n, 'link' FROM generate_series(1, 20) AS n;
  refused := false;
  BEGIN
    INSERT INTO public.meeting_summary_tasks (tenant_id, recording_id, title, source)
      VALUES (tenant, rec, 'one too many', 'link');
  EXCEPTION WHEN raise_exception THEN refused := SQLERRM = 'meeting_tasks_rate_limit';
  END;
  INSERT INTO meeting_task_results VALUES ('the 21st link task in 10 minutes is refused', refused);

  UPDATE public.zoom_recordings SET summary_tasks = '[{"title":"עוד משימה מהסיכום"}]'::jsonb WHERE id = rec;
  INSERT INTO meeting_task_results SELECT 'summary tasks skip the link limit',
    EXISTS (SELECT 1 FROM public.meeting_summary_tasks WHERE recording_id = rec AND title = 'עוד משימה מהסיכום');
END;
$test$;

INSERT INTO meeting_task_results SELECT 'share links stay closed to anon',
  NOT has_table_privilege('anon', 'public.meeting_summary_shares', 'SELECT');
INSERT INTO meeting_task_results SELECT 'tasks stay closed to anon',
  NOT has_table_privilege('anon', 'public.meeting_summary_tasks', 'SELECT');
INSERT INTO meeting_task_results SELECT 'signed-in users cannot truncate meeting tasks',
  NOT has_table_privilege('authenticated', 'public.meeting_summary_tasks', 'TRUNCATE');
INSERT INTO meeting_task_results SELECT 'sync function is not callable by authenticated',
  NOT has_function_privilege('authenticated', 'public.sync_meeting_summary_tasks()', 'EXECUTE');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM meeting_task_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Meeting summary tasks regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM meeting_task_results r WHERE passed IS NOT TRUE);
END IF; END $$;
SELECT * FROM meeting_task_results;
ROLLBACK;
