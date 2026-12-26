-- automation_logs and profiles take new rows from the service role and from
-- handle_new_user only. Runs inside a rolled-back transaction.
BEGIN;
DO $test$
DECLARE
  v_role       text;
  v_table      text;
  v_tag        text := replace(gen_random_uuid()::text, '-', '');
  v_tenant     uuid;
  v_automation uuid;
  v_user       uuid := gen_random_uuid();
  v_count      bigint;
BEGIN
  -- Policies: every INSERT policy names the service role alone.
  SELECT count(*) INTO v_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename IN ('automation_logs', 'profiles')
    AND cmd IN ('INSERT', 'ALL') AND roles <> '{service_role}';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'policies: % INSERT policies reach a role other than service_role', v_count;
  END IF;

  -- The auth trigger still creates the profile of a new account.
  INSERT INTO auth.users (id, email, aud, role)
  VALUES (v_user, 'qa-insert-policies-' || v_tag || '@example.invalid', 'authenticated', 'authenticated');
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user) THEN
    RAISE EXCEPTION 'handle_new_user: a new account has no profile';
  END IF;

  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK', 'qa-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.automations (tenant_id, name, trigger_type, action_type, configuration)
  VALUES (v_tenant, 'QA ROLLBACK', 'lead_created', 'webhook', '{}') RETURNING id INTO v_automation;

  -- Client roles are refused by the grant, whatever the row holds.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_table IN ARRAY ARRAY['automation_logs', 'profiles'] LOOP
      IF has_table_privilege(v_role, 'public.' || v_table, 'INSERT')
         OR has_any_column_privilege(v_role, 'public.' || v_table, 'INSERT') THEN
        RAISE EXCEPTION 'grants: % may insert into %', v_role, v_table;
      END IF;
      BEGIN
        EXECUTE format('SET LOCAL ROLE %I', v_role);
        IF v_table = 'automation_logs' THEN
          INSERT INTO public.automation_logs (automation_id, success) VALUES (v_automation, true);
        ELSE
          INSERT INTO public.profiles (id, email) VALUES (gen_random_uuid(), 'qa-refused-' || v_tag || '@example.invalid');
        END IF;
        RAISE EXCEPTION 'insert: % wrote to %', v_role, v_table;
      EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- expected; the subtransaction also restores the role
      END;
    END LOOP;
  END LOOP;

  -- A member still updates their own profile.
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles SET full_name = 'QA' WHERE id = v_user;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RESET ROLE;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'update: a member cannot update their own profile';
  END IF;

  -- The service role writes both tables, including the edge functions' upsert.
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  SET LOCAL ROLE service_role;
  INSERT INTO public.automation_logs (automation_id, success) VALUES (v_automation, true);
  INSERT INTO public.profiles (id, email) VALUES (v_user, 'qa-insert-policies-' || v_tag || '@example.invalid')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RESET ROLE;
  IF NOT EXISTS (SELECT 1 FROM public.automation_logs WHERE automation_id = v_automation) THEN
    RAISE EXCEPTION 'service_role: automation log missing';
  END IF;
END
$test$;
ROLLBACK;
