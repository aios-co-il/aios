-- AIOS × Claude token hook (20261211234500_claude_oauth_token_hook): a token with client_id gets
-- the role claude_oauth_no_db; tokens without it (app sessions, refreshes of them, anon) come
-- back exactly as given; only supabase_auth_admin may run the hook. One rolled-back transaction.
BEGIN;

DO $test$
DECLARE
  v_session jsonb := jsonb_build_object(
    'user_id', gen_random_uuid(),
    'authentication_method', 'password',
    'claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated',
      'aud', 'authenticated', 'session_id', gen_random_uuid()));
  v_oauth jsonb;
  v_out jsonb;
BEGIN
  v_out := public.claude_oauth_access_token_hook(v_session);
  IF v_out IS DISTINCT FROM v_session THEN
    RAISE EXCEPTION 'a session token without client_id changed: %', v_out;
  END IF;

  v_out := public.claude_oauth_access_token_hook(
    jsonb_set(v_session, '{claims,client_id}', '""'));
  IF v_out #>> '{claims,role}' <> 'authenticated' THEN
    RAISE EXCEPTION 'an empty client_id changed the role';
  END IF;

  v_oauth := jsonb_set(
    jsonb_set(v_session, '{claims,client_id}', to_jsonb(gen_random_uuid()::text)),
    '{authentication_method}', '"oauth_provider/authorization_code"');
  v_out := public.claude_oauth_access_token_hook(v_oauth);
  IF v_out #>> '{claims,role}' <> 'claude_oauth_no_db' THEN
    RAISE EXCEPTION 'an OAuth token kept role %', v_out #>> '{claims,role}';
  END IF;
  IF (v_out #- '{claims,role}') IS DISTINCT FROM (v_oauth #- '{claims,role}') THEN
    RAISE EXCEPTION 'the hook changed more than the role: %', v_out;
  END IF;

  v_out := public.claude_oauth_access_token_hook(
    jsonb_set(v_oauth, '{authentication_method}', '"token_refresh"'));
  IF v_out #>> '{claims,role}' <> 'claude_oauth_no_db' THEN
    RAISE EXCEPTION 'a refreshed OAuth token kept its role';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'claude_oauth_no_db') THEN
    RAISE EXCEPTION 'role claude_oauth_no_db exists, so OAuth tokens could reach the database';
  END IF;
  IF has_function_privilege('authenticated', 'public.claude_oauth_access_token_hook(jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_oauth_access_token_hook(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'app roles may execute the token hook';
  END IF;
  IF NOT has_function_privilege('supabase_auth_admin', 'public.claude_oauth_access_token_hook(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Auth cannot execute the token hook';
  END IF;
END;
$test$;

ROLLBACK;
