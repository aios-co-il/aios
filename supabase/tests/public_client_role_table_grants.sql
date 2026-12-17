-- anon and authenticated must not hold TRUNCATE on any public table.
BEGIN;
CREATE TEMP TABLE public_client_table_grant_results (
  test text,
  passed boolean
) ON COMMIT DROP;

INSERT INTO public_client_table_grant_results
SELECT format('anon has no TRUNCATE on %I', c.relname),
  NOT has_table_privilege('anon', c.oid, 'TRUNCATE')
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p');

INSERT INTO public_client_table_grant_results
SELECT format('authenticated has no TRUNCATE on %I', c.relname),
  NOT has_table_privilege('authenticated', c.oid, 'TRUNCATE')
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p');

DO $test$
DECLARE
  v_fail integer;
  v_sample text;
BEGIN
  SELECT count(*) INTO v_fail
  FROM public_client_table_grant_results
  WHERE NOT passed;

  IF v_fail > 0 THEN
    SELECT string_agg(test, '; ' ORDER BY test)
    INTO v_sample
    FROM public_client_table_grant_results
    WHERE NOT passed
    LIMIT 5;
    RAISE EXCEPTION 'public_client_role_table_grants: % failing check(s); e.g. %',
      v_fail,
      coalesce(v_sample, '(none)');
  END IF;
END;
$test$;

ROLLBACK;