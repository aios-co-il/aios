-- Meeting summary Grok Bot jobs + MCP RPCs (20261217103000_meeting_summary_grok_bot).
BEGIN;
DO $test$
DECLARE
  v_tenant uuid;
  v_other uuid;
  v_agency uuid;
  v_other_agency uuid;
  v_rec uuid;
  v_client uuid;
  v_other_client uuid;
  v_campaigner uuid;
  v_job jsonb;
  v_ctx jsonb;
  v_start jsonb;
  v_job_id uuid;
  v_token text;
  v_bad uuid := 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  v_task_count int;
  v_crm_campaigner uuid;
  v_due_text text;
  v_owner uuid;
  v_member uuid;
  v_refused boolean;
  v_rls_tenant uuid;
  v_rls_insert uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  SELECT id INTO v_other FROM public.tenants WHERE id <> v_tenant ORDER BY id LIMIT 1;
  IF v_tenant IS NULL OR v_other IS NULL THEN
    RAISE EXCEPTION 'needs two tenants';
  END IF;

  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_tenant, 'QA Grok Agency')
  RETURNING id INTO v_agency;
  INSERT INTO public.agencies (tenant_id, name)
  VALUES (v_other, 'Other Agency')
  RETURNING id INTO v_other_agency;

  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_tenant, v_agency, 'QA Grok Client')
  RETURNING id INTO v_client;
  INSERT INTO public.clients (tenant_id, agency_id, name)
  VALUES (v_other, v_other_agency, 'Other Client')
  RETURNING id INTO v_other_client;

  INSERT INTO public.campaigners (tenant_id, full_name, email, active)
  VALUES (v_tenant, 'QA Staff', 'staff@example.com', true)
  RETURNING id INTO v_campaigner;

  INSERT INTO public.zoom_recordings (tenant_id, meeting_id, source, transcription)
  VALUES (v_tenant, 'grok-qa-meeting', 'meeting_bot', 'דנה: שלום')
  RETURNING id INTO v_rec;

  INSERT INTO public.tenant_meeting_summary_grok (
    tenant_id, enabled, grok_webhook_url, grok_webhook_auth
  )
  VALUES (
    v_tenant, true,
    'https://api2.cursor.sh/automations/webhook/qa-meeting-summary',
    'bearer'
  );

  IF to_regclass('vault.secrets') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url') THEN
      PERFORM vault.create_secret('https://qa.example.test', 'project_url');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'service_role_key') THEN
      PERFORM vault.create_secret('qa-service-role-key', 'service_role_key');
    END IF;
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('role', 'service_role')::text,
    true
  );
  SET LOCAL ROLE service_role;
  PERFORM public.tenant_meeting_summary_grok_secret_set(v_tenant, 'qa-meeting-grok-secret');

  v_job := jsonb_build_object(
    'purpose', 'meeting_summary',
    'recording_id', v_rec,
    'target_type', 'client',
    'target_id', v_client,
    'target_name', 'QA Grok Client',
    'tenant_id', v_tenant,
    'created_by', null,
    'client_id', v_client,
    'brief_source', 'zoom_meeting',
    'assign_client_from_summary', false
  );
  v_ctx := jsonb_build_object('transcript', 'דנה: שלום');

  v_start := public.meeting_summary_grok_job_start(v_tenant, v_rec, v_job, v_ctx);
  v_job_id := (v_start ->> 'job_id')::uuid;
  v_token := v_start ->> 'job_token';

  IF (public.get_meeting_summary_job(v_job_id, v_token) ->> 'tenant_id')::uuid <> v_tenant THEN
    RAISE EXCEPTION 'get_meeting_summary_job must return job tenant';
  END IF;

  PERFORM public.submit_meeting_summary(
    v_job_id,
    v_token,
    jsonb_build_object(
      'client_id', v_client,
      'title', 'QA Grok Client | sync | 17.12.26',
      'summary_md', '## תקציר מנהלים\n• QA',
      'extras', jsonb_build_object('short', 'קצר', 'tasks', '[]'::jsonb),
      'tasks', jsonb_build_array(
        jsonb_build_object(
          'title', 'משימה',
          'owner_member_id', v_campaigner,
          'owner_text', 'QA Staff',
          'due_date', '2026-12-20'
        )
      )
    )
  );

  SELECT count(*) INTO v_task_count
    FROM public.tasks t
   WHERE t.tenant_id = v_tenant
     AND t.client_id = v_client
     AND t.metadata ->> 'recording_id' = v_rec::text;
  IF v_task_count <> 1 THEN
    RAISE EXCEPTION 'submit must create one public.tasks row, got %', v_task_count;
  END IF;

  SELECT t.campaigner_id INTO v_crm_campaigner
    FROM public.tasks t
   WHERE t.tenant_id = v_tenant
     AND t.client_id = v_client
     AND t.title = 'משימה';
  IF v_crm_campaigner IS DISTINCT FROM v_campaigner THEN
    RAISE EXCEPTION 'public.tasks campaigner_id must match owner_member_id';
  END IF;

  -- Idempotent task upsert: second job, same recording/title updates the same CRM row.
  v_start := public.meeting_summary_grok_job_start(v_tenant, v_rec, v_job, v_ctx);
  v_job_id := (v_start ->> 'job_id')::uuid;
  v_token := v_start ->> 'job_token';
  PERFORM public.submit_meeting_summary(
    v_job_id,
    v_token,
    jsonb_build_object(
      'client_id', v_client,
      'title', 'QA Grok Client | sync | 17.12.26',
      'summary_md', '## תקציר מנהלים\n• QA updated',
      'tasks', jsonb_build_array(
        jsonb_build_object(
          'title', 'משימה',
          'owner_member_id', v_campaigner,
          'due_date', '2026-12-25'
        )
      )
    )
  );

  SELECT count(*) INTO v_task_count
    FROM public.tasks t
   WHERE t.tenant_id = v_tenant
     AND t.client_id = v_client
     AND t.title = 'משימה';
  IF v_task_count <> 1 THEN
    RAISE EXCEPTION 'resubmit must not duplicate public.tasks, got %', v_task_count;
  END IF;

  SELECT t.due_date::text INTO v_due_text
    FROM public.tasks t
   WHERE t.tenant_id = v_tenant
     AND t.title = 'משימה';
  IF v_due_text IS DISTINCT FROM '2026-12-25' THEN
    RAISE EXCEPTION 'resubmit must update existing task due_date';
  END IF;

  BEGIN
    PERFORM public.submit_meeting_summary(v_job_id, v_token, '{}'::jsonb);
    RAISE EXCEPTION 'token reuse must fail';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  v_start := public.meeting_summary_grok_job_start(v_tenant, v_rec, v_job, v_ctx);
  v_job_id := (v_start ->> 'job_id')::uuid;
  v_token := v_start ->> 'job_token';
  UPDATE public.meeting_summary_grok_jobs
  SET expires_at = now() - interval '1 minute'
  WHERE id = v_job_id;
  BEGIN
    PERFORM public.get_meeting_summary_job(v_job_id, v_token);
    RAISE EXCEPTION 'expired token must fail';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  UPDATE public.meeting_summary_grok_jobs
  SET token_consumed_at = now()
  WHERE id = v_job_id;

  v_start := public.meeting_summary_grok_job_start(v_tenant, v_rec, v_job, v_ctx);
  v_job_id := (v_start ->> 'job_id')::uuid;
  v_token := v_start ->> 'job_token';
  BEGIN
    PERFORM public.submit_meeting_summary(
      v_job_id,
      v_token,
      jsonb_build_object(
        'client_id', v_other_client,
        'title', 'x',
        'summary_md', '## x'
      )
    );
    RAISE EXCEPTION 'cross-tenant client must fail';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  UPDATE public.meeting_summary_grok_jobs
  SET token_consumed_at = now()
  WHERE id = v_job_id;

  v_start := public.meeting_summary_grok_job_start(v_tenant, v_rec, v_job, v_ctx);
  v_job_id := (v_start ->> 'job_id')::uuid;
  v_token := v_start ->> 'job_token';
  BEGIN
    PERFORM public.submit_meeting_summary(
      v_job_id,
      v_token,
      jsonb_build_object(
        'client_id', v_client,
        'title', 'x',
        'summary_md', '## x',
        'tasks', jsonb_build_array(
          jsonb_build_object(
            'title', 'bad owner',
            'owner_member_id', v_bad
          )
        )
      )
    );
    RAISE EXCEPTION 'bad owner_member_id must fail';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  IF has_function_privilege('authenticated', 'public.get_meeting_summary_job(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must not call get_meeting_summary_job';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.submit_meeting_summary(uuid, text, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role must submit meeting summary';
  END IF;

  -- RLS: owners may read Grok settings; only super admins may change webhook URL / secret.
  RESET ROLE;
  SELECT u.id INTO v_owner FROM auth.users u
  WHERE NOT public.is_super_admin(u.id) ORDER BY u.id LIMIT 1;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Requires a non-super-admin user';
  END IF;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA Grok RLS', 'qa-grok-rls-' || gen_random_uuid())
  RETURNING id INTO v_rls_tenant;
  INSERT INTO public.tenant_users (user_id, tenant_id, role)
  VALUES (v_owner, v_rls_tenant, 'owner');
  INSERT INTO public.user_active_tenant (user_id, tenant_id)
  VALUES (v_owner, v_rls_tenant)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;

  SELECT u.id INTO v_member FROM auth.users u
  WHERE NOT public.is_super_admin(u.id) AND u.id <> v_owner ORDER BY u.id LIMIT 1;
  IF v_member IS NOT NULL THEN
    INSERT INTO public.tenant_users (user_id, tenant_id, role)
    VALUES (v_member, v_rls_tenant, 'member');
    INSERT INTO public.user_active_tenant (user_id, tenant_id)
    VALUES (v_member, v_rls_tenant)
    ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;
  END IF;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA Grok RLS insert', 'qa-grok-ins-' || gen_random_uuid())
  RETURNING id INTO v_rls_insert;
  INSERT INTO public.tenant_users (user_id, tenant_id, role)
  VALUES (v_owner, v_rls_insert, 'owner');

  INSERT INTO public.tenant_meeting_summary_grok (
    tenant_id, enabled, grok_webhook_url
  )
  VALUES (v_rls_tenant, true, 'https://api2.cursor.sh/automations/webhook/qa-rls');

  PERFORM set_config('request.jwt.claim.sub', v_owner::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_owner::text, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_meeting_summary_grok g WHERE g.tenant_id = v_rls_tenant
  ) THEN
    RAISE EXCEPTION 'tenant owner must read Grok settings row';
  END IF;

  UPDATE public.user_active_tenant
  SET tenant_id = v_rls_insert
  WHERE user_id = v_owner;

  v_refused := false;
  BEGIN
    INSERT INTO public.tenant_meeting_summary_grok (tenant_id, enabled)
    VALUES (v_rls_insert, true);
  EXCEPTION WHEN insufficient_privilege THEN
    v_refused := true;
  END;
  IF NOT v_refused THEN
    RAISE EXCEPTION 'non-super-admin owner must not insert Grok settings';
  END IF;

  UPDATE public.user_active_tenant
  SET tenant_id = v_rls_tenant
  WHERE user_id = v_owner;

  UPDATE public.tenant_meeting_summary_grok
  SET grok_webhook_url = 'https://evil.example'
  WHERE tenant_id = v_rls_tenant;
  IF FOUND THEN
    RAISE EXCEPTION 'non-super-admin owner must not update Grok webhook URL';
  END IF;

  IF v_member IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', v_member::text, true);
    PERFORM set_config(
      'request.jwt.claims',
      json_build_object('sub', v_member::text, 'role', 'authenticated')::text,
      true
    );
    IF EXISTS (
      SELECT 1 FROM public.tenant_meeting_summary_grok g WHERE g.tenant_id = v_rls_tenant
    ) THEN
      RAISE EXCEPTION 'plain tenant member must not read Grok settings';
    END IF;
  END IF;

  RESET ROLE;
END
$test$;
ROLLBACK;