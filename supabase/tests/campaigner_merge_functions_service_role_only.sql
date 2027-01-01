-- The campaigner merge functions (20270101151000_campaigner_merge_functions_service_role_only) run
-- for service_role only: anon and a signed-in user are refused, and the merge that invite-user
-- runs with the service role still works. Synthetic data, rolled back.
BEGIN;
DO $test$
DECLARE
  v_fn regprocedure;
  v_role text;
  v_tenant uuid := gen_random_uuid();
  v_user uuid := gen_random_uuid();
  v_email text := 'qa-merge-' || gen_random_uuid() || '@example.invalid';
  v_kept uuid;
  v_extra uuid;
  v_merged uuid;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.merge_assigned_campaigner_duplicate(uuid, uuid)',
    'public.merge_duplicate_campaigner_pair(uuid, uuid)'
  ]::regprocedure[] LOOP
    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_function_privilege(v_role, v_fn, 'EXECUTE') THEN
        RAISE EXCEPTION '% must not be able to execute %', v_role, v_fn;
      END IF;
    END LOOP;
    IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'service_role must be able to execute %', v_fn;
    END IF;
  END LOOP;

  -- ── The service role still merges a second card of the same person ──────
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA merge', 'qa-merge-' || v_tenant);
  INSERT INTO auth.users (id, email) VALUES (v_user, v_email);
  INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA kept', v_tenant) RETURNING id INTO v_kept;
  INSERT INTO public.campaigners (full_name, tenant_id, email) VALUES ('QA extra', v_tenant, v_email) RETURNING id INTO v_extra;
  INSERT INTO public.profiles (id, email, campaigner_id) VALUES (v_user, v_email, v_kept)
  ON CONFLICT (id) DO UPDATE SET email = excluded.email, campaigner_id = excluded.campaigner_id;

  PERFORM set_config('role', 'service_role', true);
  v_merged := public.merge_assigned_campaigner_duplicate(v_kept, v_extra);
  PERFORM set_config('role', 'postgres', true);

  IF v_merged IS DISTINCT FROM v_kept OR EXISTS (SELECT 1 FROM public.campaigners WHERE id = v_extra) THEN
    RAISE EXCEPTION 'service_role: the second card was not merged into the first';
  END IF;
END;
$test$;

SELECT 'Campaigner merge functions: service role only' AS result;
ROLLBACK;
