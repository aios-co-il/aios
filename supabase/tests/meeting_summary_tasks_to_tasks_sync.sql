-- meeting_summary_tasks (summary source) mirror into public.tasks; rolls back.
BEGIN;
CREATE TEMP TABLE meeting_crm_task_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid;
  other_tenant uuid;
  agency uuid;
  client uuid;
  campaigner uuid;
  other_campaigner uuid;
  rec uuid;
  mtask uuid;
  crm_count int;
  crm_campaigner uuid;
  crm_status public.task_status;
  crm_meta jsonb;
  queued_before bigint;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK meeting CRM tasks', 'qa-meeting-crm-' || gen_random_uuid())
    RETURNING id INTO tenant;
  INSERT INTO public.agencies (name, tenant_id)
    VALUES ('QA ROLLBACK agency', tenant)
    RETURNING id INTO agency;
  INSERT INTO public.clients (name, agency_id, tenant_id)
    VALUES ('QA ROLLBACK client', agency, tenant)
    RETURNING id INTO client;
  INSERT INTO public.campaigners (tenant_id, full_name, email)
    VALUES (tenant, 'דני קמפיינר', 'danny@qa.test')
    RETURNING id INTO campaigner;
  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, agency_id, client_id, summary_tasks)
    VALUES (tenant, 'qa-meeting-crm', agency, client,
      '[{"title":"לשלוח הצעה","owner":"דני קמפיינר","due_date":"2026-12-20"}]'::jsonb)
    RETURNING id INTO rec;

  SELECT id INTO mtask
    FROM public.meeting_summary_tasks
   WHERE recording_id = rec AND title = 'לשלוח הצעה';

  SELECT count(*) INTO crm_count
    FROM public.tasks t
   WHERE t.tenant_id = tenant
     AND t.metadata->>'meeting_summary_task_id' = mtask::text;
  INSERT INTO meeting_crm_task_results VALUES ('summary task creates one CRM task', crm_count = 1);

  SELECT t.campaigner_id, t.status, t.metadata
    INTO crm_campaigner, crm_status, crm_meta
    FROM public.tasks t
   WHERE t.metadata->>'meeting_summary_task_id' = mtask::text;
  INSERT INTO meeting_crm_task_results VALUES (
    'assignee resolved by campaigner name',
    crm_campaigner = campaigner);
  INSERT INTO meeting_crm_task_results VALUES (
    'recording_id stored in task metadata',
    crm_meta->>'recording_id' = rec::text);
  INSERT INTO meeting_crm_task_results VALUES (
    'due_date copied to CRM task',
    EXISTS (
      SELECT 1 FROM public.tasks t
       WHERE t.metadata->>'meeting_summary_task_id' = mtask::text
         AND t.due_date = '2026-12-20'::date
    ));
  INSERT INTO meeting_crm_task_results VALUES (
    'client_id copied to CRM task',
    EXISTS (
      SELECT 1 FROM public.tasks t
       WHERE t.metadata->>'meeting_summary_task_id' = mtask::text
         AND t.client_id = client
    ));

  UPDATE public.meeting_summary_tasks
     SET title = 'לשלוח הצעה מעודכנת'
   WHERE id = mtask;
  SELECT count(*) INTO crm_count
    FROM public.tasks t
   WHERE t.tenant_id = tenant
     AND t.metadata->>'meeting_summary_task_id' = mtask::text;
  INSERT INTO meeting_crm_task_results VALUES ('title update does not duplicate', crm_count = 1);
  INSERT INTO meeting_crm_task_results SELECT
    'title update propagates',
    t.title = 'לשלוח הצעה מעודכנת'
    FROM public.tasks t WHERE t.metadata->>'meeting_summary_task_id' = mtask::text;

  UPDATE public.meeting_summary_tasks
     SET owner = 'danny@qa.test', done_at = now()
   WHERE id = mtask;
  SELECT t.campaigner_id, t.status
    INTO crm_campaigner, crm_status
    FROM public.tasks t
   WHERE t.metadata->>'meeting_summary_task_id' = mtask::text;
  INSERT INTO meeting_crm_task_results VALUES ('assignee resolved by email', crm_campaigner = campaigner);
  INSERT INTO meeting_crm_task_results VALUES ('done_at marks CRM task done', crm_status = 'done');

  INSERT INTO public.meeting_summary_tasks (tenant_id, recording_id, title, source)
    VALUES (tenant, rec, 'משימה מקישור', 'link')
    RETURNING id INTO mtask;
  SELECT count(*) INTO crm_count
    FROM public.tasks t
   WHERE t.metadata->>'meeting_summary_task_id' = mtask::text;
  INSERT INTO meeting_crm_task_results VALUES ('link source does not create CRM task', crm_count = 0);

  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK meeting CRM other', 'qa-meeting-crm-other-' || gen_random_uuid())
    RETURNING id INTO other_tenant;
  INSERT INTO public.campaigners (tenant_id, full_name, email)
    VALUES (other_tenant, 'דני קמפיינר', 'other@qa.test')
    RETURNING id INTO other_campaigner;
  UPDATE public.meeting_summary_tasks
     SET owner = 'דני קמפיינר'
   WHERE recording_id = rec AND title = 'לשלוח הצעה מעודכנת';
  SELECT t.campaigner_id INTO crm_campaigner
    FROM public.tasks t
   WHERE t.title = 'לשלוח הצעה מעודכנת'
     AND t.tenant_id = tenant;
  INSERT INTO meeting_crm_task_results VALUES (
    'campaigner match stays tenant-scoped',
    crm_campaigner IS DISTINCT FROM other_campaigner AND crm_campaigner = campaigner);

  PERFORM vault.create_secret('https://qa-meeting-crm.example.test/', 'project_url');
  PERFORM vault.create_secret('qa-meeting-crm-worker-key', 'task_worker_anon_key');
  SELECT count(*) INTO queued_before FROM net.http_request_queue;
  INSERT INTO public.meeting_summary_tasks (tenant_id, recording_id, title, source, owner)
    VALUES (tenant, rec, 'משימה לבדיקת תור', 'summary', 'danny@qa.test')
    RETURNING id INTO mtask;
  INSERT INTO meeting_crm_task_results
    SELECT 'unsuppressed summary insert grows notify queue',
      count(*) = queued_before + 1
    FROM net.http_request_queue;

  PERFORM set_config('aios.suppress_task_notifications', 'on', true);
  SELECT count(*) INTO queued_before FROM net.http_request_queue;
  UPDATE public.meeting_summary_tasks
     SET title = title
   WHERE id = mtask;
  INSERT INTO meeting_crm_task_results
    SELECT 'backfill touch does not enqueue notifications',
      count(*) = queued_before
    FROM net.http_request_queue;
END;
$test$;

INSERT INTO meeting_crm_task_results SELECT
  'sync function is not callable by authenticated',
  NOT has_function_privilege(
    'authenticated',
    'public.sync_meeting_summary_task_to_tasks()',
    'EXECUTE');

INSERT INTO meeting_crm_task_results SELECT
  'resolver is not callable by authenticated',
  NOT has_function_privilege(
    'authenticated',
    'public.resolve_meeting_summary_task_campaigner(uuid, text)',
    'EXECUTE');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM meeting_crm_task_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Meeting summary CRM task sync failed: %',
    (SELECT jsonb_agg(to_jsonb(r)) FROM meeting_crm_task_results r WHERE passed IS NOT TRUE);
END IF; END $$;
SELECT * FROM meeting_crm_task_results;
ROLLBACK;