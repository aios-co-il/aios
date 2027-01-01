-- pulse_campaign_records (20261226070000, aios#2520): returns exactly the
-- campaign-level rows the crm_records policies let the caller read, page by page
-- without a repeated or missing row, and does not read rows outside the period.
-- Synthetic users, tenants and rows inside one transaction that is rolled back.
BEGIN;

-- Reads every page of 7 rows, continuing after the last row, as the dashboard does.
CREATE FUNCTION pg_temp.read_pages(p_tables uuid[]) RETURNS uuid[]
  LANGUAGE plpgsql AS $$
DECLARE
  v_ids uuid[] := '{}';
  v_row record;
  v_table uuid;
  v_day text;
  v_id uuid;
  v_found integer;
BEGIN
  LOOP
    v_found := 0;
    FOR v_row IN
      SELECT * FROM public.pulse_campaign_records(
        p_tables, '2026-11-17', '2026-12-22', v_table, v_day, v_id, 7)
    LOOP
      v_found := v_found + 1;
      v_ids := v_ids || v_row.id;
      v_table := v_row.table_id;
      v_day := v_row.day;
      v_id := v_row.id;
    END LOOP;
    EXIT WHEN v_found < 7;
  END LOOP;
  RETURN v_ids;
END;
$$;

-- The same rows read from the table, under the caller's row security.
CREATE FUNCTION pg_temp.read_direct(p_tables uuid[]) RETURNS uuid[]
  LANGUAGE sql AS $$
  SELECT coalesce(array_agg(id ORDER BY table_id, data ->> 'date', id), '{}')
  FROM public.crm_records
  WHERE table_id = ANY (p_tables)
    AND data ->> 'date' BETWEEN '2026-11-17' AND '2026-12-22'
    AND lower(coalesce(nullif(data ->> 'entity_level', ''), 'campaign')) = 'campaign';
$$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_own uuid;
  v_source uuid;
  v_other uuid;
  v_shared_agency uuid;
  v_private_agency uuid;
  v_tables uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_case record;
  v_paged uuid[];
  v_direct uuid[];
  v_plan json;
  v_pages bigint;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-pulse-records-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_stranger, v_admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK pulse own', 'qa-pulse-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK pulse source', 'qa-pulse-source-' || v_tag) RETURNING id INTO v_source;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK pulse other', 'qa-pulse-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_member, 'campaigner'),
    (v_other, v_stranger, 'owner');
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_member, v_own),
    (v_stranger, v_other);
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_admin, 'super_admin', NULL);
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA ROLLBACK pulse shared', v_source) RETURNING id INTO v_shared_agency;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA ROLLBACK pulse private', v_source) RETURNING id INTO v_private_agency;
  INSERT INTO public.agency_tenant_access (source_tenant_id, agency_id, accessing_tenant_id)
  VALUES (v_source, v_shared_agency, v_own);

  -- Bulk rows only: skip the per-row triggers and foreign keys while loading.
  SET LOCAL session_replication_role = replica;

  -- Table 1 is the member's own, table 2 comes through the shared agency and
  -- table 3 is the source tenant's own. Each has 2 campaigns and 1 ad a day for
  -- 40 days up to 2026-12-24, so 36 days and 72 campaign rows fall in the period.
  INSERT INTO public.crm_tables (id, tenant_id, agency_id, name, slug) VALUES
    (v_tables[1], v_own, NULL, 'QA', 'qa-pulse-1-' || v_tag),
    (v_tables[2], v_source, v_shared_agency, 'QA', 'qa-pulse-2-' || v_tag),
    (v_tables[3], v_source, v_private_agency, 'QA', 'qa-pulse-3-' || v_tag);
  INSERT INTO public.crm_records (table_id, tenant_id, agency_id, data)
  SELECT owned.table_id, owned.tenant_id, owned.agency_id,
    jsonb_build_object('date', to_char(date '2026-12-24' - d, 'YYYY-MM-DD'))
      || CASE c
        WHEN 1 THEN '{}'::jsonb
        WHEN 2 THEN '{"entity_level": "Campaign"}'
        ELSE '{"entity_level": "ad"}'
      END
  FROM (VALUES
    (v_tables[1], v_own, NULL::uuid),
    (v_tables[2], v_source, v_shared_agency),
    (v_tables[3], v_source, v_private_agency)
  ) AS owned (table_id, tenant_id, agency_id)
  CROSS JOIN generate_series(0, 39) d
  CROSS JOIN generate_series(1, 3) c;

  -- 20,000 older rows of the member's own table, all outside the period, and one
  -- whose date text is longer than an index entry may be.
  INSERT INTO public.crm_records (table_id, tenant_id, data)
  SELECT v_tables[1], v_own,
    jsonb_build_object('date', to_char(date '2026-10-31' - (g % 365), 'YYYY-MM-DD'), 'pad', repeat('x', 400))
  FROM generate_series(1, 20000) g;
  INSERT INTO public.crm_records (table_id, tenant_id, data)
  SELECT v_tables[1], v_own, jsonb_build_object('date', string_agg(md5(g::text), ''))
  FROM generate_series(1, 1000) g;

  SET LOCAL session_replication_role = origin;
  ANALYZE public.crm_records;

  FOR v_case IN
    SELECT * FROM (VALUES
      ('member', v_member, 144),
      ('stranger', v_stranger, 0),
      ('super admin', v_admin, 216)
    ) AS c (caller, user_id, expected)
  LOOP
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_case.user_id, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    v_paged := pg_temp.read_pages(v_tables);
    v_direct := pg_temp.read_direct(v_tables);
    RESET ROLE;
    IF cardinality(v_paged) <> v_case.expected THEN
      RAISE EXCEPTION '%: expected % rows, got %', v_case.caller, v_case.expected, cardinality(v_paged);
    END IF;
    IF v_paged IS DISTINCT FROM v_direct THEN
      RAISE EXCEPTION '%: the pages differ from the rows row security allows', v_case.caller;
    END IF;
  END LOOP;

  -- The report moved to an agency that is not shared: its rows leave with it.
  UPDATE public.crm_tables SET agency_id = v_private_agency WHERE id = v_tables[2];
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_member, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_paged := pg_temp.read_pages(v_tables);
  v_direct := pg_temp.read_direct(v_tables);
  RESET ROLE;
  IF cardinality(v_paged) <> 72 OR v_paged IS DISTINCT FROM v_direct THEN
    RAISE EXCEPTION 'moved report: expected the 72 own rows, got % and %',
      cardinality(v_paged), cardinality(v_direct);
  END IF;
  UPDATE public.crm_tables SET agency_id = v_shared_agency WHERE id = v_tables[2];

  -- One page costs what the page holds, not what the table holds (over 1,000 pages).
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_member, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE format(
    'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM public.pulse_campaign_records(%L, %L, %L)',
    v_tables, '2026-11-17', '2026-12-22'
  ) INTO v_plan;
  RESET ROLE;
  v_pages := (v_plan -> 0 -> 'Plan' ->> 'Shared Hit Blocks')::bigint
    + (v_plan -> 0 -> 'Plan' ->> 'Shared Read Blocks')::bigint;
  RAISE NOTICE 'pages read: %', v_pages;
  IF v_pages > 500 THEN
    RAISE EXCEPTION 'read % pages for 144 rows', v_pages;
  END IF;

  -- Part of a page key would skip rows, so it is refused.
  BEGIN
    PERFORM public.pulse_campaign_records(v_tables, '2026-11-17', '2026-12-22', v_tables[1]);
    RAISE EXCEPTION 'a partial page key must be refused' USING ERRCODE = 'P0001';
  EXCEPTION
    WHEN invalid_parameter_value THEN NULL;
  END;

  IF has_function_privilege('anon',
    'public.pulse_campaign_records(uuid[], text, text, uuid, text, uuid, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not run pulse_campaign_records';
  END IF;
  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'Pulse campaign records: same rows as row security, complete pages, bounded reads passed' AS result;
ROLLBACK;
