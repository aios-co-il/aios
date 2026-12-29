-- Ad account watch (20261229150000_ad_account_watch): the tables stay with the service role, and
-- one org's incident never overwrites another's. Synthetic rows, rolled back.
BEGIN;
DO $test$
DECLARE
  v_table text;
  v_role text;
  v_tenants uuid[];
BEGIN
  FOREACH v_table IN ARRAY ARRAY['ad_account_watch_scopes', 'ad_account_watch_incidents'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || v_table)::regclass) THEN
      RAISE EXCEPTION '%: RLS must be on', v_table;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = v_table) THEN
      RAISE EXCEPTION '%: must have no policy', v_table;
    END IF;
    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_table_privilege(v_role, 'public.' || v_table, 'SELECT, INSERT, UPDATE, DELETE') THEN
        RAISE EXCEPTION '%: % must have no access', v_table, v_role;
      END IF;
    END LOOP;
  END LOOP;

  INSERT INTO public.tenants (name, slug)
  VALUES ('QA watch a', 'qa-watch-a-' || gen_random_uuid()),
         ('QA watch b', 'qa-watch-b-' || gen_random_uuid());
  SELECT array_agg(id) INTO v_tenants FROM public.tenants WHERE slug LIKE 'qa-watch-%';
  INSERT INTO public.ad_account_watch_incidents (tenant_id, ad_account_id, problem, pending)
  SELECT unnest(v_tenants), 'act_1', 'status:3', 'opened';
  IF (SELECT count(*) FROM public.ad_account_watch_incidents WHERE ad_account_id = 'act_1') <> 2 THEN
    RAISE EXCEPTION 'each org must keep its own incident';
  END IF;

  BEGIN
    UPDATE public.ad_account_watch_incidents SET pending = 'other' WHERE ad_account_id = 'act_1';
    RAISE EXCEPTION 'an unknown pending message must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$test$;
ROLLBACK;
