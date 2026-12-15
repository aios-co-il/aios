-- Lead RPC tenant guard (20261207163000_leads_rpcs_tenant_guard): an owner
-- reads their own tenant through get_leads_by_stages, count_leads_by_tags and
-- get_leads_by_tags, is refused (42501) for another tenant, and anon cannot
-- call them. Synthetic users, tenants and leads in one rolled-back transaction.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_own_tag uuid;
  v_foreign_tag uuid;
  v_lead uuid;
  v_result jsonb;
  v_count integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-rpc-guard-' || u || '@example.invalid' FROM unnest(ARRAY[v_owner, v_other]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK rpc own', 'qa-rpc-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK rpc foreign', 'qa-rpc-foreign-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_foreign, v_other, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_own),
    (v_other, 'owner', v_foreign);
  INSERT INTO public.lead_pipeline_stages (tenant_id, stage_key, label)
  VALUES (v_own, 'new', 'New'), (v_foreign, 'new', 'New')
  ON CONFLICT (tenant_id, stage_key) DO NOTHING;
  INSERT INTO public.chat_tags (tenant_id, name) VALUES (v_own, 'QA own') RETURNING id INTO v_own_tag;
  INSERT INTO public.chat_tags (tenant_id, name) VALUES (v_foreign, 'QA foreign') RETURNING id INTO v_foreign_tag;

  INSERT INTO public.leads (tenant_id, company_name, status) VALUES (v_own, 'QA own lead', 'new') RETURNING id INTO v_lead;
  INSERT INTO public.chat_contact_tags (tag_id, user_id, tenant_id, lead_id) VALUES (v_own_tag, v_owner, v_own, v_lead);
  INSERT INTO public.leads (tenant_id, company_name, status) VALUES (v_foreign, 'QA foreign lead', 'new') RETURNING id INTO v_lead;
  INSERT INTO public.chat_contact_tags (tag_id, user_id, tenant_id, lead_id) VALUES (v_foreign_tag, v_other, v_foreign, v_lead);

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  v_result := public.get_leads_by_stages(p_tenant_id => v_own);
  IF (v_result->'new'->>'total_count')::int <> 1 THEN
    RAISE EXCEPTION 'owner: own Kanban must show the own lead, got %', v_result->'new';
  END IF;

  IF public.count_leads_by_tags(v_own, ARRAY[v_own_tag]) <> 1 THEN
    RAISE EXCEPTION 'owner: own tag count must be 1';
  END IF;

  SELECT count(*) INTO v_count FROM public.get_leads_by_tags(v_own, ARRAY[v_own_tag]);
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner: own tag page must hold 1 lead, held %', v_count; END IF;

  BEGIN
    PERFORM public.get_leads_by_stages(p_tenant_id => v_foreign);
    RAISE EXCEPTION 'owner: foreign Kanban must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.count_leads_by_tags(v_foreign, ARRAY[v_foreign_tag]);
    RAISE EXCEPTION 'owner: foreign tag count must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM count(*) FROM public.get_leads_by_tags(v_foreign, ARRAY[v_foreign_tag]);
    RAISE EXCEPTION 'owner: foreign tag page must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  -- A direct backend connection, with no API JWT, still reads any tenant.
  PERFORM public.get_leads_by_stages(p_tenant_id => v_foreign);
END
$test$;

DO $$ BEGIN
  IF has_function_privilege('anon', 'public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean, timestamptz, timestamptz, date, date)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean, timestamptz, timestamptz, date, date)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.get_chat_contacts(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'lead RPCs must not be callable by anon, nor get_chat_contacts(uuid) by signed-in users';
  END IF;
END $$;
SELECT 'Lead RPC tenant guard: own tenant, foreign tenant refused, anon passed' AS result;
ROLLBACK;
