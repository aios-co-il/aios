-- QA for 20261218040000: user_managed_agencies links stay inside the linked user's
-- tenant, writes need a read_write share, replace RPC tenant pick and delete scope,
-- stale-link pruning and the client_belongs_to_tenant oracle.
-- Probes run in subtransactions rolled back with SQLSTATE QA000, so one hole
-- cannot hide another; all failures are reported together.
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

CREATE FUNCTION pg_temp.qa_link_exists(p_user uuid, p_agency uuid)
RETURNS boolean
LANGUAGE sql
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_managed_agencies
    WHERE user_id = p_user AND agency_id = p_agency
  );
$fn$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_fail text[] := ARRAY[]::text[];
  v_rows bigint;
  v_ok boolean;
  v_t1 uuid;
  v_t2 uuid;
  v_t3 uuid;
  v_t4 uuid;
  v_owner1 uuid := gen_random_uuid();
  v_owner2 uuid := gen_random_uuid();
  v_mgr1 uuid := gen_random_uuid();
  v_mgr1b uuid := gen_random_uuid();
  v_camp1 uuid := gen_random_uuid();
  v_dual uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_owner_multi uuid := gen_random_uuid();
  v_multi_target uuid := gen_random_uuid();
  v_tri uuid := gen_random_uuid();
  v_ag1 uuid;
  v_ag2 uuid;
  v_ag4 uuid;
  v_client1 uuid;
  v_sp1 uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA links 1', 'qa-links-1-' || v_tag) RETURNING id INTO v_t1;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA links 2', 'qa-links-2-' || v_tag) RETURNING id INTO v_t2;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA links 3', 'qa-links-3-' || v_tag) RETURNING id INTO v_t3;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA links 4', 'qa-links-4-' || v_tag) RETURNING id INTO v_t4;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-links-' || v_tag || '-' || u || '@example.invalid'
  FROM unnest(
    ARRAY[
      v_owner1, v_owner2, v_mgr1, v_mgr1b, v_camp1, v_dual, v_super,
      v_owner_multi, v_multi_target, v_tri
    ]
  ) AS u;

  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t1, v_owner1, 'owner'),
    (v_t2, v_owner2, 'owner'),
    (v_t1, v_mgr1, 'team_manager'),
    (v_t1, v_mgr1b, 'team_manager'),
    (v_t1, v_camp1, 'member'),
    (v_t1, v_dual, 'team_manager'),
    (v_t2, v_dual, 'team_manager'),
    (v_t3, v_owner_multi, 'owner'),
    (v_t4, v_owner_multi, 'owner'),
    (v_t3, v_multi_target, 'team_manager'),
    (v_t4, v_multi_target, 'team_manager'),
    (v_t1, v_tri, 'team_manager');
  -- v_tri's older membership makes t3 the owner of links to agencies both tenants hold.
  INSERT INTO public.tenant_users (tenant_id, user_id, role, created_at)
  VALUES (v_t3, v_tri, 'team_manager', now() - interval '1 day');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner1, 'owner', v_t1),
    (v_owner2, 'owner', v_t2),
    (v_mgr1, 'team_manager', v_t1),
    (v_mgr1b, 'team_manager', v_t1),
    (v_camp1, 'campaigner', v_t1),
    (v_dual, 'team_manager', v_t1),
    (v_dual, 'team_manager', v_t2),
    (v_super, 'super_admin', NULL),
    (v_owner_multi, 'owner', v_t3),
    (v_owner_multi, 'owner', v_t4),
    (v_multi_target, 'team_manager', v_t3),
    (v_multi_target, 'team_manager', v_t4);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner1, v_t1),
    (v_owner2, v_t2),
    (v_mgr1, v_t1),
    (v_camp1, v_t1),
    (v_dual, v_t1),
    (v_super, v_t2);

  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA links ag1', v_t1) RETURNING id INTO v_ag1;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA links ag2', v_t2) RETURNING id INTO v_ag2;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA links ag4', v_t4) RETURNING id INTO v_ag4;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA links client 1', v_t1, v_ag1) RETURNING id INTO v_client1;
  INSERT INTO public.sales_people (full_name, tenant_id, agency_id)
  VALUES ('QA links SP 1', v_t1, v_ag1) RETURNING id INTO v_sp1;

  INSERT INTO public.agency_tenant_access (
    source_tenant_id, agency_id, accessing_tenant_id, access_level
  ) VALUES (v_t2, v_ag2, v_t1, 'read_only');

  INSERT INTO public.user_managed_agencies (user_id, agency_id) VALUES
    (v_owner2, v_ag2),
    (v_dual, v_ag2),
    (v_dual, v_ag1),
    (v_mgr1, v_ag1);

  -- A read-only share does not expose tenant 2's links to tenant 1's owner.
  PERFORM pg_temp.qa_sign_in(v_owner1);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows
  FROM public.user_managed_agencies
  WHERE agency_id = v_ag2;
  RESET ROLE;
  IF v_rows <> 0 THEN
    v_fail := v_fail || format('read share select: owner1 sees %s tenant-2 links for ag2', v_rows);
  END IF;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    DELETE FROM public.user_managed_agencies
    WHERE user_id = v_owner2 AND agency_id = v_ag2;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'read share delete: owner1 deleted owner2''s ag2 link'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('read share delete raised ' || SQLERRM);
  END;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    UPDATE public.user_managed_agencies
    SET user_id = v_mgr1
    WHERE user_id = v_owner2 AND agency_id = v_ag2;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'read share update: owner1 reassigned owner2''s ag2 link to mgr1'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' OR insufficient_privilege THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('read share update raised ' || SQLERRM);
  END;

  -- Reassigning onto a link dual already has is denied by policy, not the unique index.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    UPDATE public.user_managed_agencies
    SET user_id = v_dual
    WHERE user_id = v_owner2 AND agency_id = v_ag2;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'read share update: owner1 reassigned owner2''s ag2 link to dual'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' OR insufficient_privilege THEN NULL;
    WHEN unique_violation THEN
      v_fail := v_fail || 'read share update: reassign hit the unique index instead of RLS'::text;
    WHEN OTHERS THEN v_fail := v_fail || ('read share update onto existing raised ' || SQLERRM);
  END;

  -- replace(user, []) for a user in both tenants removes only tenant 1's link.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_dual, ARRAY[]::uuid[]);
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_dual, v_ag2) THEN
      v_fail := v_fail || 'read share rpc: replace(dual, []) wiped tenant 2''s ag2 link'::text;
    END IF;
    IF pg_temp.qa_link_exists(v_dual, v_ag1) THEN
      v_fail := v_fail || 'same-tenant: replace(dual, []) kept tenant 1''s own ag1 link'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('read share rpc: replace(dual, []) raised ' || SQLERRM);
  END;

  -- Writes need a read_write share; a read-only share is not enough to link.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.user_managed_agencies (user_id, agency_id)
    VALUES (v_mgr1, v_ag2);
    v_fail := v_fail || 'write share: owner1 linked mgr1 to read-only ag2'::text;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' OR insufficient_privilege THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('write share insert raised ' || SQLERRM);
  END;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[v_ag1, v_ag2]);
    v_fail := v_fail || 'write share: replace linked mgr1 to read-only ag2'::text;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%agency not accessible%' THEN
        v_fail := v_fail || ('write share: unexpected error ' || SQLERRM);
      END IF;
  END;

  UPDATE public.agency_tenant_access
  SET access_level = 'read_write'
  WHERE agency_id = v_ag2 AND accessing_tenant_id = v_t1;

  -- Same-tenant flows with a read_write share.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[v_ag1, v_ag2]);
    SELECT count(*) INTO v_rows
    FROM public.user_managed_agencies
    WHERE user_id = v_mgr1;
    IF v_rows <> 2 THEN
      v_fail := v_fail || format('same-tenant: owner1 sees %s of mgr1''s 2 links', v_rows);
    END IF;

    UPDATE public.user_managed_agencies
    SET user_id = v_mgr1b
    WHERE user_id = v_mgr1 AND agency_id = v_ag1;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN
      v_fail := v_fail || 'same-tenant: owner1 could not reassign mgr1''s ag1 link to mgr1b'::text;
    END IF;

    DELETE FROM public.user_managed_agencies
    WHERE user_id = v_mgr1b AND agency_id = v_ag1;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN
      v_fail := v_fail || 'same-tenant: owner1 could not delete mgr1b''s ag1 link'::text;
    END IF;

    INSERT INTO public.user_managed_agencies (user_id, agency_id)
    VALUES (v_mgr1, v_ag1);
    RESET ROLE;
  EXCEPTION
    WHEN OTHERS THEN v_fail := v_fail || ('same-tenant flow raised ' || SQLERRM);
  END;

  -- A read_write share still leaves a dual member's link with the agency's own tenant.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_dual, ARRAY[]::uuid[]);
    DELETE FROM public.user_managed_agencies
    WHERE user_id = v_dual AND agency_id = v_ag2;
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_dual, v_ag2) THEN
      v_fail := v_fail || 'rw share: tenant 1 removed dual''s ag2 link held by tenant 2'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('rw share raised ' || SQLERRM);
  END;

  -- Downgrade to read_only: the link stays listed and can be kept or removed.
  UPDATE public.agency_tenant_access
  SET access_level = 'read_only'
  WHERE agency_id = v_ag2 AND accessing_tenant_id = v_t1;
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[v_ag1, v_ag2]);
    RESET ROLE;
  EXCEPTION
    WHEN OTHERS THEN
      v_fail := v_fail || ('downgrade: keeping an existing read-only link raised ' || SQLERRM);
  END;
  PERFORM pg_temp.qa_sign_in(v_owner1);
  SET LOCAL ROLE authenticated;
  PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[v_ag1]);
  RESET ROLE;
  IF pg_temp.qa_link_exists(v_mgr1, v_ag2) THEN
    v_fail := v_fail || 'downgrade: omitting a read-only link did not remove it'::text;
  END IF;

  -- Full revoke: the next replace prunes the stale links it can no longer see.
  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  VALUES (v_mgr1, v_ag2)
  ON CONFLICT (user_id, agency_id) DO NOTHING;
  INSERT INTO public.sales_person_agencies (sales_person_id, agency_id) VALUES
    (v_sp1, v_ag1),
    (v_sp1, v_ag2);
  DELETE FROM public.agency_tenant_access
  WHERE agency_id = v_ag2 AND accessing_tenant_id = v_t1;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner2);
    SET LOCAL ROLE authenticated;
    PERFORM public.prune_orphan_user_managed_agencies(v_t1, v_mgr1);
    v_fail := v_fail || 'revoke: owner2 ran prune for a tenant-1 user'::text;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' OR insufficient_privilege THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('revoke: outsider prune raised ' || SQLERRM);
  END;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner2);
    SET LOCAL ROLE authenticated;
    v_ok := public.caller_can_manage_agency_link(v_t1, v_mgr1, v_ag1, false);
    RESET ROLE;
    IF v_ok THEN
      v_fail := v_fail || 'oracle: caller_can_manage_agency_link answered for owner2 in tenant 1'::text;
    END IF;
  EXCEPTION
    WHEN undefined_function OR insufficient_privilege THEN NULL;
  END;

  PERFORM pg_temp.qa_sign_in(v_owner1);
  SET LOCAL ROLE authenticated;
  PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[v_ag1]);
  PERFORM public.replace_sales_person_agencies(v_sp1, ARRAY[v_ag1]);
  RESET ROLE;
  IF EXISTS (
    SELECT 1 FROM public.sales_person_agencies
    WHERE sales_person_id = v_sp1 AND agency_id = v_ag2
  ) THEN
    v_fail := v_fail || 'revoke: replace_sales_person_agencies left sp1''s stale ag2 link'::text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sales_person_agencies
    WHERE sales_person_id = v_sp1 AND agency_id = v_ag1
  ) THEN
    v_fail := v_fail || 'revoke: replace_sales_person_agencies removed sp1''s ag1 link'::text;
  END IF;
  IF pg_temp.qa_link_exists(v_mgr1, v_ag2) THEN
    v_fail := v_fail || 'revoke: replace left mgr1''s stale ag2 link'::text;
  END IF;
  IF NOT pg_temp.qa_link_exists(v_mgr1, v_ag1) THEN
    v_fail := v_fail || 'revoke: replace removed mgr1''s ag1 link'::text;
  END IF;
  IF NOT pg_temp.qa_link_exists(v_dual, v_ag2) THEN
    v_fail := v_fail || 'revoke: pruning removed dual''s ag2 link held by tenant 2'::text;
  END IF;

  -- team_manager and campaigner cannot write links, their own included.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_mgr1);
    SET LOCAL ROLE authenticated;
    BEGIN
      INSERT INTO public.user_managed_agencies (user_id, agency_id)
      VALUES (v_mgr1b, v_ag1);
      v_fail := v_fail || 'team_manager inserted a link'::text;
    EXCEPTION
      WHEN insufficient_privilege THEN NULL;
    END;
    DELETE FROM public.user_managed_agencies WHERE user_id = v_mgr1;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'team_manager deleted own link'::text;
    END IF;
    UPDATE public.user_managed_agencies SET user_id = v_mgr1b WHERE user_id = v_mgr1;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'team_manager reassigned own link'::text;
    END IF;
    BEGIN
      PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[]::uuid[]);
      v_fail := v_fail || 'team_manager ran replace_user_managed_agencies'::text;
    EXCEPTION
      WHEN insufficient_privilege THEN NULL;
    END;

    PERFORM pg_temp.qa_sign_in(v_camp1);
    SELECT count(*) INTO v_rows FROM public.user_managed_agencies;
    IF v_rows <> 0 THEN
      v_fail := v_fail || format('campaigner sees %s links', v_rows);
    END IF;
    BEGIN
      INSERT INTO public.user_managed_agencies (user_id, agency_id)
      VALUES (v_camp1, v_ag1);
      v_fail := v_fail || 'campaigner inserted a link'::text;
    EXCEPTION
      WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.replace_user_managed_agencies(v_mgr1, ARRAY[]::uuid[]);
      v_fail := v_fail || 'campaigner ran replace_user_managed_agencies'::text;
    EXCEPTION
      WHEN insufficient_privilege THEN NULL;
    END;
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_mgr1, v_ag1) THEN
      v_fail := v_fail || 'mgr1''s ag1 link is gone after denied writes'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('team_manager/campaigner probe raised ' || SQLERRM);
  END;

  -- Tenant pick: an owner of t3 and t4 acts in their validated active tenant.
  BEGIN
    INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_owner_multi, v_t3);
    PERFORM pg_temp.qa_sign_in(v_owner_multi);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_multi_target, ARRAY[v_ag4]);
    v_fail := v_fail || 'tenant pick: active t3 linked t4''s own ag4'::text;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%agency not accessible%' THEN
        v_fail := v_fail || ('tenant pick t3: unexpected error ' || SQLERRM);
      END IF;
  END;

  BEGIN
    INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_owner_multi, v_t4);
    PERFORM pg_temp.qa_sign_in(v_owner_multi);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_multi_target, ARRAY[v_ag4]);
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_multi_target, v_ag4) THEN
      v_fail := v_fail || 'tenant pick: active t4 save did not link ag4'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN
      v_fail := v_fail || ('tenant pick: active t4 not used, raised ' || SQLERRM);
  END;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner_multi);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_multi_target, ARRAY[v_ag4]);
    v_fail := v_fail || 'tenant pick: no active tenant and two candidates did not raise'::text;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%ambiguous%' THEN
        v_fail := v_fail || ('tenant pick: expected ambiguous, got ' || SQLERRM);
      END IF;
  END;

  -- Super admin pick: active tenant t2 is used, and tenant 1's link stays.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_super);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_dual, ARRAY[v_ag2]);
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_dual, v_ag1) THEN
      v_fail := v_fail || 'super pick: replace in tenant 2 wiped dual''s tenant-1 ag1 link'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN
      v_fail := v_fail || ('super pick: replace(dual, [ag2]) raised ' || SQLERRM);
  END;

  -- Two share recipients of ag2 (t1, t3): the user's older membership (t3) owns the link alone.
  BEGIN
    INSERT INTO public.agency_tenant_access (
      source_tenant_id, agency_id, accessing_tenant_id, access_level
    ) VALUES
      (v_t2, v_ag2, v_t1, 'read_write'),
      (v_t2, v_ag2, v_t3, 'read_write');
    INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_owner_multi, v_t3);

    PERFORM pg_temp.qa_sign_in(v_owner_multi);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_tri, ARRAY[v_ag2]);
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_tri, v_ag2) THEN
      v_fail := v_fail || 'two recipients: owning tenant t3 could not link ag2'::text;
    END IF;

    PERFORM pg_temp.qa_sign_in(v_owner1);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_rows
    FROM public.user_managed_agencies
    WHERE user_id = v_tri;
    IF v_rows <> 0 THEN
      v_fail := v_fail || 'two recipients: t1 owner sees t3''s link'::text;
    END IF;
    PERFORM public.replace_user_managed_agencies(v_tri, ARRAY[]::uuid[]);
    BEGIN
      PERFORM public.replace_user_managed_agencies(v_tri, ARRAY[v_ag2]);
      v_fail := v_fail || 'two recipients: t1 owner linked a link t3 owns'::text;
    EXCEPTION
      WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%agency not accessible%' THEN
          v_fail := v_fail || ('two recipients: unexpected error ' || SQLERRM);
        END IF;
    END;
    RESET ROLE;
    IF NOT pg_temp.qa_link_exists(v_tri, v_ag2) THEN
      v_fail := v_fail || 'two recipients: t1 owner removed t3''s link'::text;
    END IF;

    PERFORM pg_temp.qa_sign_in(v_owner_multi);
    SET LOCAL ROLE authenticated;
    PERFORM public.replace_user_managed_agencies(v_tri, ARRAY[]::uuid[]);
    RESET ROLE;
    IF pg_temp.qa_link_exists(v_tri, v_ag2) THEN
      v_fail := v_fail || 'two recipients: owning tenant t3 could not remove its link'::text;
    END IF;
    RAISE EXCEPTION 'qa rollback' USING ERRCODE = 'QA000';
  EXCEPTION
    WHEN SQLSTATE 'QA000' THEN NULL;
    WHEN OTHERS THEN v_fail := v_fail || ('two recipients probe raised ' || SQLERRM);
  END;

  -- Oracle: client_belongs_to_tenant answers only inside the caller's tenant.
  BEGIN
    PERFORM pg_temp.qa_sign_in(v_owner2);
    SET LOCAL ROLE authenticated;
    v_ok := public.client_belongs_to_tenant(v_client1, v_t1);
    RESET ROLE;
    IF v_ok THEN
      v_fail := v_fail || 'oracle: owner2 learned client1 belongs to tenant 1'::text;
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM pg_temp.qa_sign_in(v_mgr1);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.maskyoo_numbers (
      tenant_id, phone_last9, display_number, client_id
    ) VALUES (v_t1, '135792468', '0501357924', v_client1);
    RESET ROLE;
  EXCEPTION
    WHEN OTHERS THEN
      v_fail := v_fail || ('oracle: team manager maskyoo insert with own client raised ' || SQLERRM);
  END;

  IF has_function_privilege('anon', 'public.caller_can_manage_agency_link(uuid, uuid, uuid, boolean)', 'EXECUTE') THEN
    v_fail := v_fail || 'grants: anon can execute caller_can_manage_agency_link'::text;
  END IF;
  IF has_function_privilege('anon', 'public.resolve_managed_agencies_tenant(uuid)', 'EXECUTE') THEN
    v_fail := v_fail || 'grants: anon can execute resolve_managed_agencies_tenant'::text;
  END IF;
  IF has_function_privilege('anon', 'public.prune_orphan_user_managed_agencies(uuid, uuid)', 'EXECUTE') THEN
    v_fail := v_fail || 'grants: anon can execute prune_orphan_user_managed_agencies'::text;
  END IF;
  IF has_function_privilege('anon', 'public.prune_orphan_sales_person_agencies(uuid)', 'EXECUTE') THEN
    v_fail := v_fail || 'grants: anon can execute prune_orphan_sales_person_agencies'::text;
  END IF;

  PERFORM set_config('request.jwt.claims', '', true);

  IF cardinality(v_fail) > 0 THEN
    RAISE EXCEPTION E'junction_maskyoo_cross_tenant_links: % failure(s):\n%',
      cardinality(v_fail), array_to_string(v_fail, E'\n');
  END IF;
END;
$test$;

SELECT 'junction_maskyoo_cross_tenant_links: cross-tenant links, RPC scope and oracle passed' AS result;
ROLLBACK;
