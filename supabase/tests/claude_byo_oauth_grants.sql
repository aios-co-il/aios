-- AIOS × Claude OAuth grants (20261211230000_claude_byo_oauth_grants): a user records a grant
-- only in an org they belong to with the switch on; a new grant for the same OAuth client
-- replaces the old one; resolve returns the chosen org and scope only while the grant, switch
-- and membership hold; users never read or revoke another user's grant; resolve is service
-- role only. Synthetic data in one rolled-back transaction.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_user uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
  v_t1 uuid;
  v_t2 uuid;
  v_t3 uuid;
  v_grant uuid;
  v_row record;
  v_n integer;
  v_failed boolean;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (v_user, 'qa-claude-oauth-' || v_tag || '@example.invalid'),
    (v_other, 'qa-claude-oauth-o-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA oauth A ' || v_tag, 'qa-oauth-a-' || v_tag) RETURNING id INTO v_t1;
  INSERT INTO public.tenants (name, slug) VALUES ('QA oauth B ' || v_tag, 'qa-oauth-b-' || v_tag) RETURNING id INTO v_t2;
  INSERT INTO public.tenants (name, slug) VALUES ('QA oauth C ' || v_tag, 'qa-oauth-c-' || v_tag) RETURNING id INTO v_t3;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t1, v_user, 'member'), (v_t2, v_user, 'member'), (v_t3, v_other, 'member');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled)
  VALUES (v_t1, true), (v_t2, false), (v_t3, true);

  -- The consent page lists only the caller's orgs with the switch on.
  PERFORM pg_temp.qa_sign_in(v_user);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.claude_oauth_consent_tenants();
  RESET ROLE;
  IF v_n <> 1 THEN RAISE EXCEPTION 'consent tenants: expected 1, got %', v_n; END IF;

  -- Not a member of org C: refused.
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.claude_oauth_grant_record(v_t3, v_client, 'write');
  EXCEPTION WHEN raise_exception THEN v_failed := true;
  END;
  RESET ROLE;
  IF NOT v_failed THEN RAISE EXCEPTION 'recorded a grant in an org the user is not in'; END IF;

  -- Switch off in org B: refused.
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.claude_oauth_grant_record(v_t2, v_client, 'read');
  EXCEPTION WHEN raise_exception THEN v_failed := true;
  END;
  RESET ROLE;
  IF NOT v_failed THEN RAISE EXCEPTION 'recorded a grant with the switch off'; END IF;

  -- Unknown scope: refused.
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.claude_oauth_grant_record(v_t1, v_client, 'admin');
  EXCEPTION WHEN check_violation THEN v_failed := true;
  END;
  RESET ROLE;
  IF NOT v_failed THEN RAISE EXCEPTION 'recorded a grant with an unknown scope'; END IF;

  -- A valid grant resolves to org A with its scope.
  SET LOCAL ROLE authenticated;
  PERFORM public.claude_oauth_grant_record(v_t1, v_client, 'read');
  v_grant := public.claude_oauth_grant_record(v_t1, v_client, 'write');
  RESET ROLE;
  SELECT count(*) INTO v_n FROM public.tenant_claude_oauth_grants
  WHERE user_id = v_user AND client_id = v_client AND revoked_at IS NULL;
  IF v_n <> 1 THEN RAISE EXCEPTION 'a new grant must replace the old one, active=%', v_n; END IF;
  SELECT * INTO v_row FROM public.claude_oauth_grant_resolve(v_user, v_client);
  IF v_row.tenant_id IS DISTINCT FROM v_t1 OR v_row.scope IS DISTINCT FROM 'write' THEN
    RAISE EXCEPTION 'grant did not resolve to org A with write';
  END IF;

  -- Another user's token with the same client id resolves to nothing.
  SELECT count(*) INTO v_n FROM public.claude_oauth_grant_resolve(v_other, v_client);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved a grant for another user'; END IF;

  -- Another user cannot read or revoke it.
  PERFORM pg_temp.qa_sign_in(v_other);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.tenant_claude_oauth_grants WHERE id = v_grant;
  IF public.claude_oauth_grant_revoke(v_grant) THEN
    RESET ROLE;
    RAISE EXCEPTION 'another user revoked the grant';
  END IF;
  RESET ROLE;
  IF v_n <> 0 THEN RAISE EXCEPTION 'another user read the grant'; END IF;

  -- Switch off, or the user leaving the org: resolve refuses.
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = false WHERE tenant_id = v_t1;
  SELECT count(*) INTO v_n FROM public.claude_oauth_grant_resolve(v_user, v_client);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved with the switch off'; END IF;
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = true WHERE tenant_id = v_t1;
  DELETE FROM public.tenant_users WHERE tenant_id = v_t1 AND user_id = v_user;
  SELECT count(*) INTO v_n FROM public.claude_oauth_grant_resolve(v_user, v_client);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved after the user left the org'; END IF;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_t1, v_user, 'member');

  -- The owner revokes it: resolve refuses.
  PERFORM pg_temp.qa_sign_in(v_user);
  SET LOCAL ROLE authenticated;
  IF NOT public.claude_oauth_grant_revoke(v_grant) THEN
    RESET ROLE;
    RAISE EXCEPTION 'owner could not revoke';
  END IF;
  RESET ROLE;
  SELECT count(*) INTO v_n FROM public.claude_oauth_grant_resolve(v_user, v_client);
  IF v_n <> 0 THEN RAISE EXCEPTION 'resolved after revoke'; END IF;

  -- Resolve is service role only; nobody signed in writes the table directly.
  IF has_function_privilege('authenticated', 'public.claude_oauth_grant_resolve(uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_oauth_grant_record(uuid,uuid,text)', 'EXECUTE')
     OR has_table_privilege('authenticated', 'public.tenant_claude_oauth_grants', 'INSERT')
     OR has_table_privilege('authenticated', 'public.tenant_claude_oauth_grants', 'UPDATE') THEN
    RAISE EXCEPTION 'grant objects are reachable beyond their roles';
  END IF;

  RAISE NOTICE 'claude_byo_oauth_grants: ok';
END;
$test$;

ROLLBACK;
