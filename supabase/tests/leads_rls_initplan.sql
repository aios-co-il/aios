-- Leads policies (20261207160000_leads_rls_initplan): every auth.uid() call
-- runs once per statement, the duplicate super-admin SELECT policies are gone,
-- and an owner still sees exactly their own tenant's leads. Synthetic users,
-- tenants and leads inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_bare text;
  v_rows integer;
BEGIN
  -- A bare auth.uid() in a policy is re-evaluated for every row; wrapped as
  -- (select auth.uid()) Postgres shows it as "( SELECT auth.uid() AS uid)".
  SELECT string_agg(policyname, ', ') INTO v_bare
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'leads'
    AND (coalesce(qual, '') ~ '(?<!SELECT )auth\.uid\(\)'
      OR coalesce(with_check, '') ~ '(?<!SELECT )auth\.uid\(\)');
  IF v_bare IS NOT NULL THEN
    RAISE EXCEPTION 'leads policies call auth.uid() per row: %', v_bare;
  END IF;

  SELECT count(*) INTO v_rows
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'leads' AND policyname ILIKE 'Super admins%';
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'leads must keep one super-admin policy, found %', v_rows;
  END IF;

  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-leads-rls-' || u || '@example.invalid' FROM unnest(ARRAY[v_owner, v_other]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK leads own', 'qa-leads-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK leads foreign', 'qa-leads-foreign-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_foreign, v_other, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_own),
    (v_other, 'owner', v_foreign);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_own),
    (v_other, v_foreign);
  INSERT INTO public.leads (tenant_id, company_name, contact_name) VALUES
    (v_own, 'QA ROLLBACK own lead 1', 'QA Cohen'),
    (v_own, 'QA ROLLBACK own lead 2', 'QA Levi'),
    (v_foreign, 'QA ROLLBACK foreign lead', 'QA Cohen');

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_rows FROM public.leads WHERE tenant_id = v_own;
  IF v_rows <> 2 THEN RAISE EXCEPTION 'owner: must see both own leads, saw %', v_rows; END IF;

  SELECT count(*) INTO v_rows FROM public.leads WHERE tenant_id = v_foreign;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'owner: must see no foreign lead, saw %', v_rows; END IF;

  SELECT count(*) INTO v_rows FROM public.leads WHERE contact_name ILIKE '%Cohen%';
  IF v_rows <> 1 THEN RAISE EXCEPTION 'owner: search must find only the own lead, found %', v_rows; END IF;

  UPDATE public.leads SET contact_name = 'QA Cohen 2' WHERE tenant_id = v_foreign;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'owner: must update no foreign lead, updated %', v_rows; END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'Leads RLS: per-statement auth checks, one super-admin policy, owner tenant isolation passed' AS result;
ROLLBACK;
