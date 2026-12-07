-- Microsoft connection access (20261206153000_microsoft_connections.sql) as
-- each persona meets it. Synthetic tenant, users and connection; full rollback.
-- Runs on a scratch database, a Preview branch or Staging.
--
-- store_microsoft_connection: puts both tokens in Vault, never in the table;
--   microsoft_connection_tokens reads them back; deleting the row removes them
-- microsoft_connections: no browser role reads, writes or deletes it, not even
--   the owner, nor calls microsoft_connection_tokens
-- get_user_microsoft_connection: the owner gets their address and account
--   type; another user gets no row; anon may not call it
BEGIN;
DO $test$
DECLARE
  tag text := left(gen_random_uuid()::text, 8);
  tenant_a uuid;
  owner_a uuid := gen_random_uuid();
  other_a uuid := gen_random_uuid();
  personas jsonb;
  p jsonb;
  me uuid;
  got text; want text;
  failures text[] := '{}';
BEGIN
  -- Fixtures, as postgres.
  INSERT INTO public.tenants (name, slug) VALUES ('QA microsoft tokens', 'qa-ms-tokens-' || tag) RETURNING id INTO tenant_a;
  INSERT INTO auth.users (id, email) VALUES
    (owner_a, 'qa-ms-tokens-' || tag || '-1@example.invalid'),
    (other_a, 'qa-ms-tokens-' || tag || '-2@example.invalid');
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (tenant_a, owner_a, 'owner'), (tenant_a, other_a, 'member');
  PERFORM public.store_microsoft_connection(owner_a, tenant_a, 'at-' || tag, 'rt-' || tag,
    now() + interval '1 hour', 'User.Read', 'owner@contoso.example', '', 'work');

  -- The tokens are in Vault, and the service role reads them back.
  SELECT t.access_token || '/' || t.refresh_token INTO got FROM public.microsoft_connection_tokens(owner_a) t;
  IF got IS DISTINCT FROM 'at-' || tag || '/rt-' || tag THEN
    failures := failures || format('stored tokens: got %s', got);
  END IF;
  IF (SELECT count(*) FROM vault.secrets v
      WHERE v.name IN (public.microsoft_token_secret_name('access', owner_a),
                       public.microsoft_token_secret_name('refresh', owner_a))) <> 2 THEN
    failures := failures || 'stored tokens: not both in Vault'::text;
  END IF;

  -- want: s/u/d = select/update/delete on the table refused, t = token read
  -- refused; then the connection RPC result.
  personas := jsonb_build_array(
    jsonb_build_object('name', 'owner', 'role', 'authenticated', 'uid', owner_a, 'want', 'sudt owner@contoso.example/work'),
    jsonb_build_object('name', 'other user', 'role', 'authenticated', 'uid', other_a, 'want', 'sudt none'),
    jsonb_build_object('name', 'anon', 'role', 'anon', 'uid', NULL, 'want', 'sudt refused')
  );

  FOR p IN SELECT * FROM jsonb_array_elements(personas) LOOP
    me := (p->>'uid')::uuid;
    want := p->>'want';
    got := '';
    RESET ROLE;
    PERFORM set_config('request.jwt.claims',
      CASE WHEN me IS NULL THEN ''
        ELSE jsonb_build_object('sub', me, 'role', 'authenticated')::text END, true);
    EXECUTE format('SET LOCAL ROLE %I', p->>'role');

    BEGIN
      PERFORM 1 FROM public.microsoft_connections;
      got := got || '-';
    EXCEPTION WHEN insufficient_privilege THEN got := got || 's';
    END;

    BEGIN
      UPDATE public.microsoft_connections SET scopes = 'x';
      got := got || '-';
    EXCEPTION WHEN insufficient_privilege THEN got := got || 'u';
    END;

    BEGIN
      DELETE FROM public.microsoft_connections;
      got := got || '-';
    EXCEPTION WHEN insufficient_privilege THEN got := got || 'd';
    END;

    BEGIN
      PERFORM 1 FROM public.microsoft_connection_tokens(owner_a);
      got := got || '-';
    EXCEPTION WHEN insufficient_privilege THEN got := got || 't';
    END;

    BEGIN
      SELECT coalesce(string_agg(c.microsoft_email || '/' || c.account_type, ','), 'none')
      INTO STRICT want
      FROM public.get_user_microsoft_connection() c;
      got := got || ' ' || want;
    EXCEPTION WHEN insufficient_privilege THEN got := got || ' refused';
    END;
    want := p->>'want';

    RESET ROLE;
    RAISE NOTICE '%: %', p->>'name', got;
    IF got IS DISTINCT FROM want THEN
      failures := failures || format('%s: got %s, want %s', p->>'name', got, want);
    END IF;
  END LOOP;

  RESET ROLE;
  -- Disconnect: deleting the row removes both tokens from Vault.
  DELETE FROM public.microsoft_connections WHERE user_id = owner_a;
  IF EXISTS (SELECT 1 FROM vault.secrets v
             WHERE v.name IN (public.microsoft_token_secret_name('access', owner_a),
                              public.microsoft_token_secret_name('refresh', owner_a))) THEN
    failures := failures || 'disconnect: tokens left in Vault'::text;
  END IF;

  IF cardinality(failures) > 0 THEN
    RAISE EXCEPTION E'microsoft_connections failed:\n%', array_to_string(failures, E'\n');
  END IF;
END;
$test$;
SELECT 'Microsoft connections: tokens only in Vault and gone on disconnect, unreadable from the browser, own address only, anon refused' AS result;
ROLLBACK;
