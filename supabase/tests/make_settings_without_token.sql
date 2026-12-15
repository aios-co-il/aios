-- make_settings_status / update_make_settings (20261211141700): the settings
-- screen reads the Make row without its token and saves without resending it,
-- and both run under the caller's RLS, so another tenant's row stays out of
-- reach. Staging only: the test's own tenants and rows, an existing non-admin
-- user, and a full rollback.
BEGIN;
DO $test$
DECLARE
  actor uuid;
  t_own uuid;
  t_other uuid;
  r_own uuid;
  r_other uuid;
  st jsonb;
BEGIN
  SELECT u.id INTO actor FROM auth.users u
  WHERE NOT public.is_super_admin(u.id) ORDER BY u.id LIMIT 1;
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Requires a non-admin user';
  END IF;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK make own', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK make other', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_other;
  INSERT INTO public.tenant_users (user_id, tenant_id, role) VALUES (actor, t_own, 'owner');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, is_active, settings)
  VALUES (t_own, 'make_api', actor, false, '{"api_token":"tok-own","team_id":"7","region":"eu2"}')
  RETURNING id INTO r_own;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active, settings)
  VALUES (t_other, 'make_api', true, '{"api_token":"tok-other","team_id":"9"}')
  RETURNING id INTO r_other;

  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  SET LOCAL ROLE authenticated;

  -- Own row: no token in the answer, only whether one is saved.
  st := public.make_settings_status(t_own);
  IF st IS NULL OR st -> 'settings' ? 'api_token' OR (st ->> 'has_token')::boolean IS NOT TRUE
     OR st -> 'settings' ->> 'team_id' <> '7' OR (st ->> 'id')::uuid <> r_own THEN
    RAISE EXCEPTION 'own status wrong: %', st;
  END IF;

  -- Another tenant's row: invisible.
  IF public.make_settings_status(t_other) IS NOT NULL THEN
    RAISE EXCEPTION 'another tenant''s Make row was visible';
  END IF;

  -- Saving without a token keeps the saved one and turns the row on.
  PERFORM public.update_make_settings(r_own, '{"api_token":"","team_id":"8","region":"us1"}');
  -- Saving another tenant's row changes nothing.
  PERFORM public.update_make_settings(r_other, '{"api_token":"stolen","team_id":"1"}');
  RESET ROLE;
  IF (SELECT settings FROM public.tenant_integrations WHERE id = r_own)
     <> '{"api_token":"tok-own","team_id":"8","region":"us1"}'::jsonb
     OR NOT (SELECT is_active FROM public.tenant_integrations WHERE id = r_own) THEN
    RAISE EXCEPTION 'empty token did not keep the saved one';
  END IF;
  IF (SELECT settings ->> 'api_token' FROM public.tenant_integrations WHERE id = r_other) <> 'tok-other' THEN
    RAISE EXCEPTION 'another tenant''s Make row was changed';
  END IF;

  -- A new token replaces the saved one.
  SET LOCAL ROLE authenticated;
  PERFORM public.update_make_settings(r_own, '{"api_token":"tok-new","team_id":"8"}');
  RESET ROLE;
  IF (SELECT settings ->> 'api_token' FROM public.tenant_integrations WHERE id = r_own) <> 'tok-new' THEN
    RAISE EXCEPTION 'a new token did not replace the saved one';
  END IF;
END;
$test$;
ROLLBACK;
