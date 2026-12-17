-- agent_tools write RLS (20261217193500_agent_tools_admin_write_rls): tenant admins only.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_owner uuid := gen_random_uuid();
  v_manager uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_campaigner uuid := gen_random_uuid();
  v_viewer uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_tool_a uuid := gen_random_uuid();
  v_tool_b uuid := gen_random_uuid();
  v_rows integer;
  v_name text := 'qa-tool-' || v_tag;
  v_person uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-agent-tools-wrls-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_manager, v_member, v_campaigner, v_viewer, v_outsider]) AS u;

  INSERT INTO public.tenants (id, name, slug) VALUES
    (v_a, 'QA tools A', 'qa-tools-a-' || v_tag),
    (v_b, 'QA tools B', 'qa-tools-b-' || v_tag);

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_a, v_owner, 'owner'),
    (v_a, v_manager, 'team_manager'),
    (v_a, v_member, 'member'),
    (v_a, v_campaigner, 'campaigner'),
    (v_a, v_viewer, 'client'),
    (v_b, v_outsider, 'member');

  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_a),
    (v_manager, 'team_manager', v_a),
    (v_member, 'campaigner', v_a),
    (v_campaigner, 'campaigner', v_a),
    (v_viewer, 'campaigner', v_a),
    (v_outsider, 'campaigner', v_b);

  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_a), (v_manager, v_a), (v_member, v_a), (v_campaigner, v_a), (v_viewer, v_a), (v_outsider, v_b);

  INSERT INTO public.agent_tools (id, tenant_id, name, display_name) VALUES
    (v_tool_a, v_a, v_name, v_name),
    (v_tool_b, v_b, 'qa-other-' || v_tag, 'qa-other-' || v_tag);

  -- Owner can insert, update and delete in tenant A.
  PERFORM set_config('request.jwt.claim.sub', v_owner::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.agent_tools (id, tenant_id, name, display_name)
    VALUES (gen_random_uuid(), v_a, 'qa-owner-new-' || v_tag, 'owner new');
  UPDATE public.agent_tools SET display_name = 'owner edited' WHERE id = v_tool_a;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'owner: update matched % rows', v_rows; END IF;
  DELETE FROM public.agent_tools WHERE id = v_tool_a;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'owner: delete matched % rows', v_rows; END IF;
  RESET ROLE;

  INSERT INTO public.agent_tools (id, tenant_id, name, display_name) VALUES
    (v_tool_a, v_a, v_name || '-mgr', v_name || '-mgr');

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.agent_tools (id, tenant_id, name, display_name)
    VALUES (gen_random_uuid(), v_a, 'qa-mgr-new-' || v_tag, 'manager new');
  UPDATE public.agent_tools SET display_name = 'manager edited' WHERE id = v_tool_a;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'team_manager: update matched % rows', v_rows; END IF;
  DELETE FROM public.agent_tools WHERE id = v_tool_a;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'team_manager: delete matched % rows', v_rows; END IF;
  RESET ROLE;

  -- Campaigner, member and client viewer cannot write tenant A tools.
  FOREACH v_person IN ARRAY ARRAY[v_member, v_campaigner, v_viewer] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_person::text, true);
    SET LOCAL ROLE authenticated;
    BEGIN
      INSERT INTO public.agent_tools (id, tenant_id, name, display_name)
        VALUES (gen_random_uuid(), v_a, 'qa-denied-' || v_tag, 'denied');
      RAISE EXCEPTION 'person % inserted agent_tools', v_person;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    UPDATE public.agent_tools SET display_name = 'hack' WHERE tenant_id = v_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN RAISE EXCEPTION 'person % updated agent_tools', v_person; END IF;
    DELETE FROM public.agent_tools WHERE tenant_id = v_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN RAISE EXCEPTION 'person % deleted agent_tools', v_person; END IF;
    RESET ROLE;
  END LOOP;

  -- Tenant B cannot touch tenant A rows.
  PERFORM set_config('request.jwt.claim.sub', v_outsider::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.agent_tools SET display_name = 'x' WHERE id = v_tool_b;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'outsider updated own row unexpectedly'; END IF;
  BEGIN
    INSERT INTO public.agent_tools (id, tenant_id, name, display_name)
      VALUES (gen_random_uuid(), v_a, 'qa-cross-' || v_tag, 'cross');
    RAISE EXCEPTION 'outsider inserted in tenant A';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- anon cannot write.
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET LOCAL ROLE anon;
  BEGIN
    INSERT INTO public.agent_tools (id, tenant_id, name, display_name)
      VALUES (gen_random_uuid(), v_a, 'qa-anon-' || v_tag, 'anon');
    RAISE EXCEPTION 'anon inserted agent_tools';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END;
$test$;
SELECT 'agent_tools: owner and team_manager write; members, campaigners, client viewers, other tenants and anon are denied' AS result;
ROLLBACK;