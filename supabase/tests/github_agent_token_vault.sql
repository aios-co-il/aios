-- save_github_agent_token / github_agent_token (20261211230000): a member saves
-- the tenant's GitHub token into Vault and can never read it back; another
-- tenant's member cannot save it; only the service role reads the decrypted
-- token. Staging only: the test's own tenants and rows, an existing non-admin
-- user, and a full rollback.
BEGIN;
DO $test$
DECLARE
  actor uuid;
  t_own uuid;
  t_other uuid;
  refused boolean;
BEGIN
  SELECT u.id INTO actor FROM auth.users u
  WHERE NOT public.is_super_admin(u.id) ORDER BY u.id LIMIT 1;
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Requires a non-admin user';
  END IF;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK gh own', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK gh other', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_other;
  INSERT INTO public.tenant_users (user_id, tenant_id, role) VALUES (actor, t_own, 'owner');

  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  SET LOCAL ROLE authenticated;

  -- A member saves: the row holds the repo and only the marker.
  PERFORM public.save_github_agent_token(t_own, ' ghp_first ', 'o/r');
  IF (SELECT metadata ->> 'repo' FROM public.agent_credentials
      WHERE tenant_id = t_own AND credential_type = 'github_token') <> 'o/r' THEN
    RAISE EXCEPTION 'repo not saved';
  END IF;

  -- The browser cannot read the token column.
  refused := false;
  BEGIN
    PERFORM encrypted_value FROM public.agent_credentials WHERE tenant_id = t_own;
  EXCEPTION WHEN insufficient_privilege THEN
    refused := true;
  END;
  IF NOT refused THEN
    RAISE EXCEPTION 'authenticated could read encrypted_value';
  END IF;

  -- Nor write the table directly.
  refused := false;
  BEGIN
    INSERT INTO public.agent_credentials (tenant_id, credential_type, credential_name, encrypted_value)
    VALUES (t_own, 'github_token', 'side', 'ghp_plain');
  EXCEPTION WHEN insufficient_privilege THEN
    refused := true;
  END;
  IF NOT refused THEN
    RAISE EXCEPTION 'authenticated could insert a plain token';
  END IF;

  -- Nor call the decrypting reader.
  refused := false;
  BEGIN
    PERFORM public.github_agent_token(t_own);
  EXCEPTION WHEN insufficient_privilege THEN
    refused := true;
  END;
  IF NOT refused THEN
    RAISE EXCEPTION 'authenticated could read the decrypted token';
  END IF;

  -- Another tenant: refused.
  refused := false;
  BEGIN
    PERFORM public.save_github_agent_token(t_other, 'ghp_stolen', 'x/y');
  EXCEPTION WHEN insufficient_privilege THEN
    refused := true;
  END;
  IF NOT refused THEN
    RAISE EXCEPTION 'a non-member saved another tenant''s token';
  END IF;

  -- A second save replaces the token on the same row.
  PERFORM public.save_github_agent_token(t_own, 'ghp_second', 'o/r2');
  RESET ROLE;

  IF (SELECT count(*) FROM public.agent_credentials WHERE tenant_id = t_own) <> 1
     OR (SELECT encrypted_value FROM public.agent_credentials WHERE tenant_id = t_own)
        <> public.github_agent_token_marker() THEN
    RAISE EXCEPTION 'the row holds more than the marker';
  END IF;
  IF EXISTS (SELECT 1 FROM public.agent_credentials WHERE tenant_id = t_other) THEN
    RAISE EXCEPTION 'another tenant got a credential row';
  END IF;

  -- The edge function reads the token as service_role: check that role.
  SET LOCAL ROLE service_role;
  IF public.github_agent_token(t_own) IS DISTINCT FROM 'ghp_second' THEN
    RAISE EXCEPTION 'Vault token wrong for service_role';
  END IF;
  IF public.github_agent_token(t_other) IS NOT NULL THEN
    RAISE EXCEPTION 'another tenant got a token';
  END IF;
  RESET ROLE;
END;
$test$;
ROLLBACK;
