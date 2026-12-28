-- Who may link a connection to a source connection (20261224080000): the
-- source's owner while a member of its tenant, an admin of that tenant, a super
-- admin and the server. The test's own users and tenants, and a full rollback.
BEGIN;

CREATE FUNCTION pg_temp.sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag      text := left(gen_random_uuid()::text, 8);
  v_source   uuid; -- tenant of the source connection
  v_target   uuid; -- tenant that receives the share
  v_third    uuid; -- another tenant of v_outsider
  v_sharer   uuid := gen_random_uuid(); -- owns the source, plain member of both
  v_admin    uuid := gen_random_uuid(); -- admin of the source tenant
  v_member   uuid := gen_random_uuid(); -- plain member of the source tenant
  v_outsider uuid := gen_random_uuid(); -- owner in the target, not in the source
  v_left     uuid := gen_random_uuid(); -- owns a source in a tenant they left
  v_super    uuid := gen_random_uuid();
  v_src      uuid;
  v_left_src uuid;
  v_row      uuid;
  v_shared   uuid;
  v_user     uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-share-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_sharer, v_admin, v_member, v_outsider, v_left, v_super]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA share source', 'qa-share-s-' || v_tag) RETURNING id INTO v_source;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA share target', 'qa-share-t-' || v_tag) RETURNING id INTO v_target;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA share third', 'qa-share-3-' || v_tag) RETURNING id INTO v_third;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_source, v_sharer, 'member'), (v_target, v_sharer, 'member'),
    (v_source, v_admin, 'admin'), (v_target, v_admin, 'member'),
    (v_source, v_member, 'member'), (v_target, v_member, 'member'),
    (v_target, v_outsider, 'owner'), (v_third, v_outsider, 'owner'),
    (v_target, v_left, 'member'), (v_target, v_super, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_outsider, 'owner', v_target), (v_super, 'super_admin', NULL);
  INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, api_key, is_active)
  VALUES (v_source, v_sharer, 'facebook_lead_ads', 'qa-key', true) RETURNING id INTO v_src;
  INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, api_key, is_active)
  VALUES (v_source, v_left, 'facebook', 'qa-key', true) RETURNING id INTO v_left_src;

  -- Refused: a member who does not manage the source, a stranger, a former member.
  FOREACH v_user IN ARRAY ARRAY[v_member, v_outsider, v_left] LOOP
    PERFORM pg_temp.sign_in(v_user);
    SET LOCAL ROLE authenticated;
    BEGIN
      INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active, shared_from_integration_id)
      VALUES (v_target, v_user, 'facebook_lead_ads', true,
        CASE WHEN v_user = v_left THEN v_left_src ELSE v_src END);
      RAISE EXCEPTION 'Insert linked a source the caller does not manage (%)', v_user;
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM NOT LIKE '%may not share this connection%' THEN
        RAISE EXCEPTION 'Refused for another reason: %', SQLERRM;
      END IF;
    END;
    RESET ROLE;
  END LOOP;

  -- Refused: pointing an existing row of one's own at the source.
  PERFORM pg_temp.sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active)
  VALUES (v_target, v_outsider, 'facebook_lead_ads', true) RETURNING id INTO v_row;
  BEGIN
    UPDATE public.tenant_integrations SET shared_from_integration_id = v_src WHERE id = v_row;
    RAISE EXCEPTION 'Update linked a source the caller does not manage';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- The server links anything; the row's user edits it, but cannot move it on.
  PERFORM set_config('request.jwt.claims', '{"role": "service_role"}', true);
  SET LOCAL ROLE service_role;
  INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active, shared_from_integration_id)
  VALUES (v_target, v_outsider, 'facebook', true, v_src) RETURNING id INTO v_shared;
  RESET ROLE;
  PERFORM pg_temp.sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  UPDATE public.tenant_integrations
  SET display_name = 'renamed', tenant_id = tenant_id, shared_from_integration_id = shared_from_integration_id
  WHERE id = v_shared;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The row''s user cannot edit a shared row';
  END IF;
  BEGIN
    UPDATE public.tenant_integrations SET tenant_id = v_third WHERE id = v_shared;
    RAISE EXCEPTION 'A shared row can be moved to another tenant';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public.tenant_integrations SET shared_from_integration_id = NULL WHERE id = v_shared;
  RESET ROLE;

  -- Allowed: the source's owner, an admin of its tenant, a super admin.
  FOREACH v_user IN ARRAY ARRAY[v_sharer, v_admin, v_super] LOOP
    PERFORM pg_temp.sign_in(v_user);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.tenant_integrations (tenant_id, user_id, integration_type, is_active, shared_from_integration_id)
    VALUES (v_target, v_user, 'facebook_lead_ads', true, v_src);
    RESET ROLE;
  END LOOP;
END;
$test$;

ROLLBACK;
