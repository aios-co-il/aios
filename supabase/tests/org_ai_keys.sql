-- Whose AI keys an org runs on (20261229130000_org_ai_keys): a member reads their own org's
-- choice only; an owner cannot write it, since AIOS pays for 'aios'; a super admin can. The
-- test's own users and tenants, and a full rollback.
BEGIN;
DO $test$
DECLARE
  owner_a uuid := gen_random_uuid(); admin uuid := gen_random_uuid();
  t_a uuid; t_b uuid;
  affected integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-keys-' || u || '@example.invalid' FROM unnest(ARRAY[owner_a, admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK A', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK B', 'qa-rollback-' || gen_random_uuid()) RETURNING id INTO t_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (t_a, owner_a, 'owner');
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (owner_a, t_a)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = excluded.tenant_id;
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (owner_a, 'owner', t_a), (admin, 'super_admin', NULL);
  INSERT INTO public.org_ai_keys (tenant_id, key_source) VALUES (t_b, 'aios');

  -- The owner of A, before and after a choice.
  PERFORM set_config('request.jwt.claim.sub', owner_a::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.org_ai_keys (tenant_id, key_source) VALUES (t_a, 'aios');
    RAISE EXCEPTION 'An owner can put its org on AIOS''s keys';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  INSERT INTO public.org_ai_keys (tenant_id, key_source) VALUES (t_a, 'org');
  SET LOCAL ROLE authenticated;
  UPDATE public.org_ai_keys SET key_source = 'aios' WHERE tenant_id = t_a;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'An owner can move its org to AIOS''s keys'; END IF;
  IF (SELECT array_agg(tenant_id) FROM public.org_ai_keys) IS DISTINCT FROM ARRAY[t_a] THEN
    RAISE EXCEPTION 'A member does not see exactly its own org''s choice';
  END IF;
  BEGIN
    DELETE FROM public.org_ai_keys WHERE tenant_id = t_a;
    RAISE EXCEPTION 'An owner can delete its org''s choice';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- A super admin.
  PERFORM set_config('request.jwt.claim.sub', admin::text, true);
  INSERT INTO public.org_ai_keys (tenant_id, key_source) VALUES (t_a, 'aios')
  ON CONFLICT (tenant_id) DO UPDATE SET key_source = excluded.key_source;
  IF (SELECT key_source FROM public.org_ai_keys WHERE tenant_id = t_a) IS DISTINCT FROM 'aios' THEN
    RAISE EXCEPTION 'A super admin cannot choose an org''s keys';
  END IF;

  -- Voice in the app on AIOS's keys: open unless a super admin closes it.
  UPDATE public.org_ai_keys SET aios_app_voice = false WHERE tenant_id = t_a;
  IF (SELECT aios_app_voice FROM public.org_ai_keys WHERE tenant_id = t_a)
    OR NOT (SELECT aios_app_voice FROM public.org_ai_keys WHERE tenant_id = t_b) THEN
    RAISE EXCEPTION 'Voice in the app is not one org''s own setting, open by default';
  END IF;

  -- The daily limits.
  IF has_function_privilege('authenticated', 'public.claim_org_ai_key_use(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'A client can spend an org''s daily uses';
  END IF;
  RESET ROLE;
  UPDATE public.org_ai_keys SET chats_per_day = 2 WHERE tenant_id = t_a;
  IF NOT (public.claim_org_ai_key_use(t_a, 'chat') AND public.claim_org_ai_key_use(t_a, 'chat')) THEN
    RAISE EXCEPTION 'A use within the limit is refused';
  END IF;
  IF public.claim_org_ai_key_use(t_a, 'chat') THEN RAISE EXCEPTION 'The daily limit does not stop'; END IF;
  IF NOT (public.claim_org_ai_key_use(t_a, 'speech') AND public.claim_org_ai_key_use(t_b, 'chat')) THEN
    RAISE EXCEPTION 'A use without a limit, or of another org, is refused';
  END IF;

  -- Without a session.
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.org_ai_keys;
    RAISE EXCEPTION 'Anyone can read which keys an org runs on';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END;
$test$;
ROLLBACK;
