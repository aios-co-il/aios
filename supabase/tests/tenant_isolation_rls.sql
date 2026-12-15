-- Tenant isolation through RLS (TENANT_ISOLATION.md): a signed-in member of
-- one tenant reads no row of another tenant in any public table that has a
-- tenant_id, and no policy on such a table opens it to every caller.
-- Synthetic user and tenants, plus one row per table for the other tenant
-- where a table has none and accepts one, inside one transaction that is rolled back.
BEGIN;

-- Tables whose rows of another tenant a member may read on purpose. Each entry
-- says why. Empty today: add a table only with the reason in this comment.
CREATE TEMP TABLE qa_cross_tenant_allowed (table_name text PRIMARY KEY);

-- Value for one required column of a synthetic row of the other tenant
-- (p_ctx: its tenant, agency, client and user): those keys for references to
-- them, a row of the other tenant for a reference to another tenant table
-- (added when missing), else a plain value of the column's type. Returns NULL
-- when no value fits, and the insert then fails.
CREATE FUNCTION pg_temp.qa_fill_value(p_table text, p_column text, p_ctx jsonb, p_depth integer)
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_target regclass;
  v_target_key text;
  v_id text;
  v_type regtype;
  v_enum text;
  v_allowed text;
BEGIN
  SELECT k.confrelid::regclass, fa.attname INTO v_target, v_target_key
  FROM pg_constraint k
  JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
  JOIN pg_attribute fa ON fa.attrelid = k.confrelid AND fa.attnum = k.confkey[1]
  WHERE k.contype = 'f' AND k.conrelid = format('public.%I', p_table)::regclass
    AND cardinality(k.conkey) = 1 AND a.attname = p_column
  LIMIT 1;

  IF v_target IS NOT NULL THEN
    IF v_target = 'public.tenants'::regclass THEN RETURN quote_literal(p_ctx->>'tenant'); END IF;
    IF v_target = 'public.agencies'::regclass THEN RETURN quote_literal(p_ctx->>'agency'); END IF;
    IF v_target = 'public.clients'::regclass THEN RETURN quote_literal(p_ctx->>'client'); END IF;
    IF v_target IN ('auth.users'::regclass, 'public.profiles'::regclass) THEN RETURN quote_literal(p_ctx->>'user'); END IF;

    -- Another tenant table: one of the other tenant's rows, added when missing.
    IF p_depth >= 3 OR NOT EXISTS (
      SELECT 1 FROM pg_attribute ta
      WHERE ta.attrelid = v_target AND ta.attname = 'tenant_id' AND NOT ta.attisdropped
    ) THEN
      RETURN NULL;
    END IF;
    EXECUTE format('SELECT %I::text FROM %s WHERE tenant_id::text = $1 LIMIT 1', v_target_key, v_target)
    INTO v_id USING p_ctx->>'tenant';
    IF v_id IS NULL AND pg_temp.qa_seed_row(v_target, p_ctx, p_depth + 1) THEN
      EXECUTE format('SELECT %I::text FROM %s WHERE tenant_id::text = $1 LIMIT 1', v_target_key, v_target)
      INTO v_id USING p_ctx->>'tenant';
    END IF;
    RETURN quote_literal(v_id);
  END IF;

  SELECT a.atttypid::regtype INTO v_type
  FROM pg_attribute a
  WHERE a.attrelid = format('public.%I', p_table)::regclass AND a.attname = p_column;
  SELECT quote_literal(e.enumlabel) INTO v_enum
  FROM pg_enum e WHERE e.enumtypid = v_type ORDER BY e.enumsortorder LIMIT 1;
  IF v_enum IS NOT NULL THEN RETURN v_enum || '::' || v_type::text; END IF;

  -- A text column limited by a CHECK to a list of values: its first value.
  SELECT m.value INTO v_allowed
  FROM pg_constraint k
  CROSS JOIN LATERAL (
    SELECT (regexp_match(pg_get_constraintdef(k.oid),
      '\(?' || quote_ident(p_column) || '\)?(?:::text)?\s*=\s*(?:ANY\s*\(\(?ARRAY\[)?''([^'']*)'''))[1] AS value
  ) m
  WHERE k.contype = 'c' AND k.conrelid = format('public.%I', p_table)::regclass AND m.value IS NOT NULL
  LIMIT 1;
  IF v_allowed IS NOT NULL THEN RETURN quote_literal(v_allowed); END IF;

  RETURN CASE
    WHEN v_type IN ('text'::regtype, 'character varying'::regtype) THEN quote_literal('qa')
    WHEN v_type IN ('integer'::regtype, 'bigint'::regtype, 'smallint'::regtype, 'numeric'::regtype,
                    'real'::regtype, 'double precision'::regtype) THEN '1'
    WHEN v_type = 'boolean'::regtype THEN 'false'
    WHEN v_type IN ('jsonb'::regtype, 'json'::regtype) THEN quote_literal('{}')
    WHEN v_type IN ('timestamp with time zone'::regtype, 'timestamp without time zone'::regtype) THEN 'now()'
    WHEN v_type = 'date'::regtype THEN 'current_date'
    WHEN v_type = 'uuid'::regtype THEN 'gen_random_uuid()'
    WHEN v_type::text LIKE '%[]' THEN quote_literal('{}')
  END;
END
$fn$;

-- Adds one row of the other tenant to a table, when the table accepts a row
-- with the values above; returns whether it did. A failed insert leaves nothing.
CREATE FUNCTION pg_temp.qa_seed_row(p_table regclass, p_ctx jsonb, p_depth integer DEFAULT 0)
RETURNS boolean
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_name text := (SELECT relname FROM pg_class WHERE oid = p_table);
  v_columns text[];
  v_values text[];
BEGIN
  SELECT array_agg(quote_ident(a.attname) ORDER BY a.attnum),
         array_agg(pg_temp.qa_fill_value(v_name, a.attname, p_ctx, p_depth) ORDER BY a.attnum)
  INTO v_columns, v_values
  FROM pg_attribute a
  WHERE a.attrelid = p_table
    AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = '' AND a.attidentity = ''
    AND (a.attname = 'tenant_id' OR (a.attnotnull AND NOT a.atthasdef));
  IF array_position(v_values, NULL) IS NOT NULL THEN
    RETURN false;
  END IF;

  BEGIN
    EXECUTE format('INSERT INTO %s (%s) VALUES (%s)',
      p_table, array_to_string(v_columns, ', '), array_to_string(v_values, ', '));
    RETURN true;
  EXCEPTION WHEN OTHERS THEN
    RETURN false;
  END;
END
$fn$;

-- No policy on a tenant table answers true for every anon or signed-in caller.
DO $test$
DECLARE
  v_open text;
BEGIN
  SELECT string_agg(format('%s.%s (%s)', p.tablename, p.policyname, p.cmd), ', ' ORDER BY p.tablename)
  INTO v_open
  FROM pg_policies p
  JOIN information_schema.columns c
    ON c.table_schema = p.schemaname AND c.table_name = p.tablename AND c.column_name = 'tenant_id'
  WHERE p.schemaname = 'public'
    AND p.roles && ARRAY['anon', 'authenticated', 'public']::name[]
    AND (btrim(coalesce(p.qual, '')) = 'true' OR btrim(coalesce(p.with_check, '')) = 'true')
    AND p.tablename NOT IN (SELECT table_name FROM qa_cross_tenant_allowed);

  IF v_open IS NOT NULL THEN
    RAISE EXCEPTION 'Policies open a tenant table to every caller: %', v_open;
  END IF;
END
$test$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_other_user uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_other_agency uuid;
  v_other_client uuid;
  v_ctx jsonb;
  v_table text;
  v_rows bigint;
  v_tables integer := 0;
  v_covered integer := 0;
  v_leaks text[] := ARRAY[]::text[];
  v_untested text[] := ARRAY[]::text[];
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_member, 'qa-tenant-isolation-' || v_tag || '@example.invalid'),
         (v_other_user, 'qa-tenant-isolation-other-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-iso-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-iso-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (user_id, tenant_id, role) VALUES (v_member, v_own, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_member, 'owner', v_own);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_member, v_own);

  -- Rows of the other tenant that the seed may not hold.
  INSERT INTO public.ai_usage_log (tenant_id, source, model, tokens_in, tokens_out, cost_usd)
  VALUES (v_other, 'qa', 'qa-model', 1, 1, 0.01);
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA ROLLBACK other', v_other) RETURNING id INTO v_other_agency;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA ROLLBACK other', v_other, v_other_agency) RETURNING id INTO v_other_client;
  INSERT INTO public.tenant_users (user_id, tenant_id, role) VALUES (v_other_user, v_other, 'owner');
  INSERT INTO public.profiles (id, email)
  VALUES (v_other_user, 'qa-tenant-isolation-other-' || v_tag || '@example.invalid')
  ON CONFLICT (id) DO NOTHING;
  v_ctx := jsonb_build_object('tenant', v_other, 'agency', v_other_agency, 'client', v_other_client, 'user', v_other_user);

  FOR v_table IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id'
      AND c.table_name NOT IN (SELECT table_name FROM qa_cross_tenant_allowed)
    ORDER BY c.table_name
  LOOP
    v_tables := v_tables + 1;

    -- Rows of another tenant that exist at all, read past RLS, or one added now.
    EXECUTE format('SELECT count(*) FROM public.%I WHERE tenant_id IS NOT NULL AND tenant_id::text <> $1', v_table)
    INTO v_rows USING v_own::text;
    IF v_rows = 0 AND NOT pg_temp.qa_seed_row(format('public.%I', v_table)::regclass, v_ctx) THEN
      v_untested := v_untested || v_table;
      CONTINUE;
    END IF;
    v_covered := v_covered + 1;

    -- The same rows as the member sees them.
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_member, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    BEGIN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE tenant_id IS NOT NULL AND tenant_id::text <> $1', v_table)
      INTO v_rows USING v_own::text;
    EXCEPTION WHEN insufficient_privilege THEN
      v_rows := 0;
    END;
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);

    IF v_rows > 0 THEN
      v_leaks := v_leaks || format('%s (%s rows)', v_table, v_rows);
    END IF;
  END LOOP;

  RAISE NOTICE 'Tenant tables: %, tested with rows of another tenant: %', v_tables, v_covered;
  RAISE NOTICE 'Not tested (no row of another tenant could be added): %', array_to_string(v_untested, ', ');
  IF cardinality(v_leaks) > 0 THEN
    RAISE EXCEPTION 'A member of one tenant reads rows of another tenant in: %', array_to_string(v_leaks, ', ');
  END IF;
END
$test$;
SELECT 'Tenant isolation: no open policy on a tenant table, and no tenant table shows another tenant''s rows to a member' AS result;
ROLLBACK;
