-- Child tenant users must not read agency-only client rows (updates, tasks, notes).
BEGIN;

CREATE FUNCTION pg_temp.qa_act(p_user uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('role', 'none', true);
  PERFORM set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  PERFORM set_config('role', 'authenticated', true);
END;
$$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_agency uuid;
  v_child uuid;
  v_child_agency uuid;
  v_client uuid;
  v_child_client uuid;
  v_owner uuid;
  v_child_member uuid;
  v_seen bigint;
BEGIN
  SELECT ur.tenant_id, ur.user_id
  INTO v_agency, v_owner
  FROM public.user_roles AS ur
  WHERE ur.role = 'owner'::public.app_role
    AND NOT public.is_super_admin(ur.user_id)
  LIMIT 1;

  IF v_agency IS NULL THEN
    RAISE NOTICE 'skip: no fixture tenant';
    RETURN;
  END IF;

  v_child_member := gen_random_uuid();
  INSERT INTO auth.users (id, email)
  VALUES (v_child_member, 'qa-child-' || v_tag || '@example.test');

  INSERT INTO public.tenants (name, slug, status, org_type)
  VALUES ('QA child iso ' || v_tag, 'qa-iso-' || v_tag, 'active', 'organization')
  RETURNING id INTO v_child;

  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_child, v_child_member, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  VALUES (v_child_member, 'team_manager'::public.app_role, v_child);

  SELECT c.id INTO v_client FROM public.clients c WHERE c.tenant_id = v_agency LIMIT 1;
  IF v_client IS NULL THEN
    RAISE EXCEPTION 'need agency client';
  END IF;

  INSERT INTO public.agencies (tenant_id, name, is_default, status)
  VALUES (v_child, 'QA child agency ' || v_tag, true, 'active')
  RETURNING id INTO v_child_agency;

  INSERT INTO public.clients (tenant_id, agency_id, name, status)
  VALUES (v_child, v_child_agency, 'Child copy ' || v_tag, 'active')
  RETURNING id INTO v_child_client;

  INSERT INTO public.client_tenant_provisions (
    source_client_id, source_tenant_id, child_tenant_id, child_client_id, created_by
  ) VALUES (v_client, v_agency, v_child, v_child_client, v_owner);

  INSERT INTO public.client_updates (client_id, tenant_id, user_id, content)
  VALUES (v_client, v_agency, v_owner, 'agency secret ' || v_tag);

  PERFORM pg_temp.qa_act(v_child_member);

  SELECT count(*)::bigint INTO v_seen
  FROM public.client_updates
  WHERE client_id = v_client;

  IF v_seen <> 0 THEN
    RAISE EXCEPTION 'child tenant user read % agency client_updates rows', v_seen;
  END IF;

  SELECT count(*)::bigint INTO v_seen FROM public.tasks WHERE client_id = v_client;
  IF v_seen <> 0 THEN
    RAISE EXCEPTION 'child tenant user read agency tasks';
  END IF;
END
$test$;
ROLLBACK;