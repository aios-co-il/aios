-- WhatsApp gateway line assignments (20261220140000_wa_line_assignments): who gets which level on
-- a line from an assignment to the organization, an agency, a campaigner, a client's team or a
-- client; that an assignment refuses a scope of another organization; that only a line admin
-- writes assignments and that no assignment carries admin; that the gateway counts only a line
-- bound to its instance by the instance's API key; and that an account cannot link itself to a
-- campaigner. The test's own users, tenants, lines, gateway rows and assignments, with a full rollback.
BEGIN;
DO $test$
DECLARE
  v_tag text := gen_random_uuid()::text;
  u_owner uuid := gen_random_uuid();
  u_member uuid := gen_random_uuid();
  u_campaigner uuid := gen_random_uuid();
  u_agency uuid := gen_random_uuid();
  u_team uuid := gen_random_uuid();
  u_outsider uuid := gen_random_uuid();
  t_own uuid;
  t_other uuid;
  v_agency uuid;
  v_other_agency uuid;
  c_campaigner uuid;
  c_agency uuid;
  c_team uuid;
  v_client uuid;
  v_line uuid;
  v_other_line uuid;
  v_level public.wa_line_access_level;
  v_rows integer;
  v_gw_user integer;
  v_iid text := 'qa-wl-' || substr(md5(v_tag), 1, 16);
  v_key text := 'wgk_qa_' || replace(gen_random_uuid()::text, '-', '');
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-wa-line-' || u || '@example.invalid'
  FROM unnest(ARRAY[u_owner, u_member, u_campaigner, u_agency, u_team, u_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-wl-own-' || v_tag) RETURNING id INTO t_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-wl-other-' || v_tag) RETURNING id INTO t_other;

  -- Everyone but the outsider belongs to t_own; only u_owner runs it.
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (t_own, u_owner, 'owner'),
    (t_own, u_member, 'member'),
    (t_own, u_campaigner, 'member'),
    (t_own, u_agency, 'member'),
    (t_own, u_team, 'member'),
    (t_other, u_outsider, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (u_owner, 'owner', t_own);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (u_owner, t_own)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = excluded.tenant_id;

  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK agency', t_own) RETURNING id INTO v_agency;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK other agency', t_other) RETURNING id INTO v_other_agency;
  INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA ROLLBACK c1', t_own) RETURNING id INTO c_campaigner;
  INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA ROLLBACK c2', t_own) RETURNING id INTO c_agency;
  INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA ROLLBACK c3', t_own) RETURNING id INTO c_team;
  INSERT INTO public.profiles (id, email, campaigner_id)
  SELECT p.id, 'qa-wa-line-' || p.id || '@example.invalid', p.campaigner_id
  FROM (VALUES (u_member, NULL::uuid), (u_campaigner, c_campaigner), (u_agency, c_agency), (u_team, c_team)) AS p (id, campaigner_id)
  ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id;
  INSERT INTO public.campaigner_agencies (campaigner_id, agency_id) VALUES (c_agency, v_agency);
  INSERT INTO public.clients (name, tenant_id, agency_id) VALUES ('QA ROLLBACK client', t_own, v_agency) RETURNING id INTO v_client;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client, c_team);

  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, api_key, settings)
  VALUES (t_own, 'manus_wa', u_owner, 'private', v_key, jsonb_build_object('instance_id', v_iid))
  RETURNING id INTO v_line;

  -- The gateway instance the line is bound to: filed under t_own, and the line holds its key.
  INSERT INTO wa_gateway.users ("openId") VALUES (v_iid) RETURNING id INTO v_gw_user;
  INSERT INTO wa_gateway.instances (id, "userId", name, "apiKey", tenant_id)
  VALUES (v_iid, v_gw_user, 'QA ROLLBACK', v_key, t_own);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, settings)
  VALUES (t_other, 'manus_wa', u_outsider, 'org', jsonb_build_object('instance_id', 'qa-wl-other-' || v_tag))
  RETURNING id INTO v_other_line;

  -- Before any assignment: only the owner has a level on the private line.
  IF public.wa_line_access_level(v_line, u_owner) IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'The line owner is not admin';
  END IF;
  IF public.wa_line_access_level(v_line, u_member) IS NOT NULL THEN
    RAISE EXCEPTION 'A member sees a private line with no assignment';
  END IF;

  -- One assignment per kind of scope.
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level) VALUES
    (t_own, v_line, 'campaigner', c_campaigner, 'operate'),
    (t_own, v_line, 'agency', v_agency, 'view'),
    (t_own, v_line, 'client_team', v_client, 'operate');

  IF public.wa_line_access_level(v_line, u_campaigner) IS DISTINCT FROM 'operate' THEN
    RAISE EXCEPTION 'The assigned campaigner does not operate the line';
  END IF;
  IF public.wa_line_access_level(v_line, u_agency) IS DISTINCT FROM 'view' THEN
    RAISE EXCEPTION 'A campaigner of the assigned agency does not view the line';
  END IF;
  IF public.wa_line_access_level(v_line, u_team) IS DISTINCT FROM 'operate' THEN
    RAISE EXCEPTION 'The client''s team does not operate the line';
  END IF;
  IF public.wa_line_access_level(v_line, u_member) IS NOT NULL THEN
    RAISE EXCEPTION 'An unassigned member sees the line';
  END IF;
  IF public.wa_line_access_level(v_line, u_outsider) IS NOT NULL THEN
    RAISE EXCEPTION 'Another organization''s owner sees the line';
  END IF;

  -- A team member who left the client loses the line.
  UPDATE public.client_team SET end_date = current_date - 1 WHERE client_id = v_client AND campaigner_id = c_team;
  IF public.wa_line_access_level(v_line, u_team) IS NOT NULL THEN
    RAISE EXCEPTION 'A campaigner who left the client''s team keeps the line';
  END IF;

  -- The whole organization, and the strongest level wins.
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level)
  VALUES (t_own, v_line, 'tenant', t_own, 'view');
  IF public.wa_line_access_level(v_line, u_member) IS DISTINCT FROM 'view' THEN
    RAISE EXCEPTION 'An organization assignment does not reach a member';
  END IF;
  IF public.wa_line_access_level(v_line, u_campaigner) IS DISTINCT FROM 'operate' THEN
    RAISE EXCEPTION 'The campaigner''s stronger level was lost';
  END IF;

  -- tenant_id comes from the line, never from the row.
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id)
  VALUES (t_other, v_line, 'client', v_client);
  SELECT count(*) INTO v_rows FROM public.wa_line_assignments
  WHERE integration_id = v_line AND scope_type = 'client' AND tenant_id = t_own;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'An assignment kept a tenant_id other than its line''s';
  END IF;

  -- Refused: a scope of another organization, and a line that is not a gateway line.
  BEGIN
    INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id)
    VALUES (t_own, v_line, 'agency', v_other_agency);
    RAISE EXCEPTION 'An assignment took another organization''s agency';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id)
    VALUES (t_own, v_line, 'tenant', t_other);
    RAISE EXCEPTION 'An assignment took another organization';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Refused: an assignment that would grant admin (rosters members edit reach it).
  BEGIN
    INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level)
    VALUES (t_own, v_line, 'campaigner', c_campaigner, 'admin');
    RAISE EXCEPTION 'An assignment granted admin';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- The gateway: per-instance levels inside the session's organization only.
  SELECT l.access_level INTO v_level
  FROM public.wa_gateway_instance_levels(t_own, u_campaigner) l
  WHERE l.instance_id = v_iid;
  IF v_level IS DISTINCT FROM 'operate' THEN
    RAISE EXCEPTION 'The gateway does not see the campaigner''s level';
  END IF;
  SELECT count(*) INTO v_rows FROM public.wa_gateway_instance_levels(t_other, u_campaigner);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'The gateway lists another organization''s instance';
  END IF;
  IF NOT public.wa_gateway_is_tenant_admin(t_own, u_owner) OR public.wa_gateway_is_tenant_admin(t_own, u_member) THEN
    RAISE EXCEPTION 'wa_gateway_is_tenant_admin is wrong for owner or member';
  END IF;

  -- A member who files their own line naming the instance, without its key, gets nothing on it.
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, api_key, settings)
  VALUES (t_own, 'manus_wa', u_member, 'private', 'wgk_guess', jsonb_build_object('instance_id', v_iid));
  SELECT l.access_level INTO v_level
  FROM public.wa_gateway_instance_levels(t_own, u_member) l
  WHERE l.instance_id = v_iid;
  IF v_level IS DISTINCT FROM 'view' THEN
    RAISE EXCEPTION 'A line claiming the instance without its key changed the member''s level: %', v_level;
  END IF;

  -- An instance the gateway files under another organization is not this organization's.
  UPDATE wa_gateway.instances SET tenant_id = t_other WHERE id = v_iid;
  SELECT count(*) INTO v_rows FROM public.wa_gateway_instance_levels(t_own, u_campaigner);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'The gateway counts an instance filed under another organization';
  END IF;
  UPDATE wa_gateway.instances SET tenant_id = t_own WHERE id = v_iid;

  -- An assignment on the other organization's line, which RLS must hide below.
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id)
  VALUES (t_other, v_other_line, 'tenant', t_other);
  SELECT count(*) INTO v_rows FROM public.wa_line_assignments WHERE integration_id = v_other_line;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'The foreign assignment was not written';
  END IF;

  -- RLS: a campaigner (operate) sees the assignments but cannot add one; an admin can.
  PERFORM set_config('request.jwt.claim.sub', u_campaigner::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.wa_line_assignments WHERE integration_id = v_line;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'A line user cannot see its assignments';
  END IF;
  SELECT count(*) INTO v_rows FROM public.wa_line_assignments WHERE integration_id = v_other_line;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'A user sees another organization''s assignments';
  END IF;
  BEGIN
    INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level)
    VALUES (t_own, v_line, 'campaigner', c_agency, 'operate');
    RAISE EXCEPTION 'An operator added an assignment';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.wa_line_access_level(v_line, u_owner);
    RAISE EXCEPTION 'authenticated can read another user''s level';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- An account cannot link itself to another campaigner to inherit that campaigner's lines.
  PERFORM set_config('request.jwt.claim.sub', u_member::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.profiles SET campaigner_id = c_campaigner WHERE id = u_member;
    RAISE EXCEPTION 'A member linked their own account to a campaigner';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  IF public.wa_line_access_level(v_line, u_member) IS DISTINCT FROM 'view' THEN
    RAISE EXCEPTION 'A refused self-link still changed the member''s level';
  END IF;

  -- The organization's owner links an account to a campaigner, as the user dialog does.
  PERFORM set_config('request.jwt.claim.sub', u_owner::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles SET campaigner_id = c_agency WHERE id = u_team;
  RESET ROLE;
  IF (SELECT campaigner_id FROM public.profiles WHERE id = u_team) IS DISTINCT FROM c_agency THEN
    RAISE EXCEPTION 'The owner could not link an account to a campaigner';
  END IF;

  -- An owner by user_roles only (as the profiles update policy allows) links too.
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (u_campaigner, 'owner', t_own);
  PERFORM set_config('request.jwt.claim.sub', u_campaigner::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles SET campaigner_id = c_team WHERE id = u_team;
  RESET ROLE;
  IF (SELECT campaigner_id FROM public.profiles WHERE id = u_team) IS DISTINCT FROM c_team THEN
    RAISE EXCEPTION 'A user_roles owner could not link an account to a campaigner';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = u_campaigner AND tenant_id = t_own;

  PERFORM set_config('request.jwt.claim.sub', u_owner::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level)
  VALUES (t_own, v_line, 'campaigner', c_agency, 'operate');
  DELETE FROM public.wa_line_assignments WHERE integration_id = v_line AND scope_type = 'tenant';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'The line admin could not remove an assignment';
  END IF;
  RESET ROLE;

  -- A member cannot turn on, and another organization cannot repoint, a second line for the instance.
  UPDATE public.tenant_integrations SET is_active = true WHERE id = v_line;
  PERFORM set_config('request.jwt.claim.sub', u_member::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    -- The member's own line that names the instance (filed above) cannot go active beside v_line.
    UPDATE public.tenant_integrations SET is_active = true
    WHERE tenant_id = t_own AND user_id = u_member AND integration_type = 'manus_wa';
    RAISE EXCEPTION 'A second active line was turned on for the same gateway instance';
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM NOT LIKE '%gateway instance%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', u_outsider::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.tenant_integrations
    SET settings = jsonb_build_object('instance_id', v_iid), is_active = true
    WHERE id = v_other_line;
    RAISE EXCEPTION 'An existing line was repointed at another line''s gateway instance';
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM NOT LIKE '%gateway instance%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  -- The line itself still updates as before.
  UPDATE public.tenant_integrations SET settings = settings || '{"country_code": "972"}' WHERE id = v_line;

  -- The line's owner keeps nothing once they leave the organization.
  DELETE FROM public.tenant_users WHERE tenant_id = t_own AND user_id = u_owner;
  IF public.wa_line_access_level(v_line, u_owner) IS NOT NULL THEN
    RAISE EXCEPTION 'A line owner who left the organization keeps the line';
  END IF;

  RAISE NOTICE 'wa_line_assignments: all checks passed';
END
$test$;
ROLLBACK;
