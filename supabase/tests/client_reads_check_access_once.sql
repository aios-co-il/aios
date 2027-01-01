-- Reading clients (20270101170000_client_reads_check_access_once): every role reads exactly the
-- clients it has access to, with their teams, and the access helpers run a fixed number of times
-- per query, however many clients there are. Two organizations; the second one shares one of its
-- agencies with the first. Synthetic data, rolled back.
BEGIN;

CREATE TEMP TABLE qa_people (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid(), role text NOT NULL, card uuid NOT NULL DEFAULT gen_random_uuid()) ON COMMIT DROP;
CREATE TEMP TABLE qa_agencies (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid(), is_home boolean NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE qa_clients (id uuid NOT NULL DEFAULT gen_random_uuid(), agency text NOT NULL, is_seo boolean NOT NULL) ON COMMIT DROP;
GRANT SELECT ON qa_people, qa_agencies, qa_clients TO authenticated;
INSERT INTO qa_people (name, role) VALUES
  ('owner', 'owner'), ('team_manager', 'team_manager'), ('campaigner', 'campaigner'), ('seo', 'seo'),
  ('sales', 'sales_person'), ('member', 'member'), ('super_admin', 'member'), ('stranger', 'none');
INSERT INTO qa_agencies (name, is_home) VALUES ('first', true), ('second', true), ('shared', false), ('closed', false);

-- 50 clients in each agency; the last one is an SEO client.
INSERT INTO qa_clients (agency, is_seo)
SELECT a.name, g = 50 FROM qa_agencies a CROSS JOIN generate_series(1, 50) g;

CREATE FUNCTION pg_temp.agency(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM qa_agencies WHERE name = p_name $$;

-- Runs the query as the person and returns its single text value; p_calls gets how many times the
-- access helpers ran for it.
CREATE FUNCTION pg_temp.read_as(p_name text, p_query text, OUT p_value text, OUT p_calls bigint) LANGUAGE plpgsql AS $$
DECLARE
  v_before bigint;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', (SELECT id FROM qa_people WHERE name = p_name)::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', (SELECT id FROM qa_people WHERE name = p_name), 'role', 'authenticated')::text, true);
  SELECT COALESCE(sum(calls), 0) INTO v_before FROM pg_stat_xact_user_functions WHERE schemaname = 'public';
  PERFORM set_config('role', 'authenticated', true);
  EXECUTE p_query INTO p_value;
  PERFORM set_config('role', 'postgres', true);
  SELECT COALESCE(sum(calls), 0) - v_before INTO p_calls FROM pg_stat_xact_user_functions WHERE schemaname = 'public';
END;
$$;

-- Fails unless the person reads exactly the expected clients per agency, the teams of the same
-- clients, and each read calls the access helpers fewer times than there are clients.
CREATE FUNCTION pg_temp.expect_clients(p_name text, p_expected text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_read record;
BEGIN
  FOR v_read IN
    SELECT q.label, r.p_value, r.p_calls
    FROM (VALUES
      ('clients', $q$SELECT COALESCE(string_agg(agency || '=' || n, ' ' ORDER BY agency), '') FROM (
        SELECT q.agency, count(*) AS n FROM public.clients c JOIN qa_clients q USING (id) GROUP BY q.agency) s$q$),
      ('teams', $q$SELECT COALESCE(string_agg(agency || '=' || n, ' ' ORDER BY agency), '') FROM (
        SELECT q.agency, count(*) AS n FROM public.client_team t JOIN qa_clients q ON q.id = t.client_id GROUP BY q.agency) s$q$)
    ) AS q(label, query)
    CROSS JOIN LATERAL pg_temp.read_as(p_name, q.query) r
  LOOP
    IF v_read.p_value <> p_expected THEN
      RAISE EXCEPTION '%: reads % [%], expected [%]', p_name, v_read.label, v_read.p_value, p_expected;
    END IF;

    IF v_read.p_calls = 0 OR v_read.p_calls >= 150 THEN
      RAISE EXCEPTION '%: reading % called the access helpers % times for 200 clients', p_name, v_read.label, v_read.p_calls;
    END IF;
  END LOOP;
END;
$$;

SET LOCAL track_functions = 'all';

DO $test$
DECLARE
  v_home uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_sales uuid := gen_random_uuid();
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO public.tenants (id, name, slug, allow_super_admin_access)
  VALUES (v_home, 'QA home', 'qa-home-' || v_home, false), (v_other, 'QA other', 'qa-other-' || v_other, false);
  INSERT INTO public.agencies (id, name, tenant_id)
  SELECT id, 'QA ' || name, CASE WHEN is_home THEN v_home ELSE v_other END FROM qa_agencies;
  INSERT INTO public.agency_tenant_access (agency_id, source_tenant_id, accessing_tenant_id, access_level)
  VALUES (pg_temp.agency('shared'), v_other, v_home, 'read_write');
  INSERT INTO public.clients (id, name, agency_id, tenant_id, is_seo_client)
  SELECT q.id, 'QA client', a.id, CASE WHEN a.is_home THEN v_home ELSE v_other END, q.is_seo
  FROM qa_clients q JOIN qa_agencies a ON a.name = q.agency;

  INSERT INTO auth.users (id, email) SELECT id, 'qa-client-reads-' || id || '@example.invalid' FROM qa_people;
  INSERT INTO public.campaigners (id, full_name, tenant_id) SELECT card, 'QA ' || name, v_home FROM qa_people;
  INSERT INTO public.sales_people (id, full_name, tenant_id, agency_id) VALUES (v_sales, 'QA sales', v_home, pg_temp.agency('second'));
  INSERT INTO public.profiles (id, email, campaigner_id, sales_person_id)
  SELECT id, 'qa-client-reads-' || id || '@example.invalid', card, CASE WHEN name = 'sales' THEN v_sales END FROM qa_people
  ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id, sales_person_id = excluded.sales_person_id;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) SELECT v_home, id, role FROM qa_people WHERE role <> 'none';
  DELETE FROM public.user_roles WHERE user_id IN (SELECT id FROM qa_people);
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  SELECT id, role::public.app_role, v_home FROM qa_people WHERE role NOT IN ('member', 'none');
  INSERT INTO public.user_roles (user_id, role, tenant_id) SELECT id, 'super_admin', NULL FROM qa_people WHERE name = 'super_admin';

  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  SELECT p.id, pg_temp.agency(a) FROM qa_people p CROSS JOIN unnest(ARRAY['first', 'closed']) a WHERE p.name = 'team_manager';
  DELETE FROM public.sales_person_agencies WHERE sales_person_id = v_sales;
  INSERT INTO public.sales_person_agencies (sales_person_id, agency_id) VALUES (v_sales, pg_temp.agency('second')), (v_sales, pg_temp.agency('closed'));

  -- Each client has one team member; the campaigner has five clients, in the first and shared agencies.
  INSERT INTO public.client_team (client_id, campaigner_id)
  SELECT id, (SELECT card FROM qa_people WHERE name = 'stranger') FROM qa_clients;
  UPDATE public.client_team t SET campaigner_id = (SELECT card FROM qa_people WHERE name = 'campaigner')
  FROM (
    (SELECT id FROM qa_clients WHERE agency = 'first' AND NOT is_seo LIMIT 3)
    UNION ALL
    (SELECT id FROM qa_clients WHERE agency = 'shared' AND NOT is_seo LIMIT 2)
  ) assigned
  WHERE t.client_id = assigned.id;
  ANALYZE public.clients;
  ANALYZE public.client_team;

  -- ── Who reads which clients ─────────────────────────────────────────────
  -- 'closed' belongs to the other organization and isn't shared: only a super admin reads it.
  PERFORM pg_temp.expect_clients('owner', 'first=50 second=50 shared=50');
  PERFORM pg_temp.expect_clients('team_manager', 'first=50 shared=50');
  PERFORM pg_temp.expect_clients('campaigner', 'first=3 shared=2');
  PERFORM pg_temp.expect_clients('seo', 'first=1 second=1 shared=1');
  PERFORM pg_temp.expect_clients('sales', 'second=50 shared=50');
  PERFORM pg_temp.expect_clients('member', 'shared=50');
  PERFORM pg_temp.expect_clients('super_admin', 'closed=50 first=50 second=50 shared=50');
END;
$test$;

-- The lists answer for the caller alone, and only signed-in people may ask.
DO $lists$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', (SELECT id FROM qa_people WHERE name = 'team_manager')::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', (SELECT id FROM qa_people WHERE name = 'team_manager'), 'role', 'authenticated')::text, true);
  IF public.my_shared_agency_ids() <> ARRAY[pg_temp.agency('shared')]
    OR NOT (public.my_managed_agency_ids() @> ARRAY[pg_temp.agency('first'), pg_temp.agency('closed')]
      AND cardinality(public.my_managed_agency_ids()) = 2) THEN
    RAISE EXCEPTION 'team manager: wrong agency lists';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '', true);
  IF cardinality(public.my_shared_agency_ids()) > 0 OR cardinality(public.my_managed_agency_ids()) > 0 THEN
    RAISE EXCEPTION 'no one signed in: the agency lists are not empty';
  END IF;

  IF has_function_privilege('anon', 'public.my_shared_agency_ids()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.my_managed_agency_ids()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon may run the agency lists';
  END IF;
END;
$lists$;

SELECT 'Clients: each role reads its clients and their teams, with the access checked once per read' AS result;
ROLLBACK;
