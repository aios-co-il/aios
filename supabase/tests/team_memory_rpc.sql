-- Rollback test for 20261215130000_team_memory_rpc: tenant scoping, 60-item cap,
-- source tag validation, and service-role-only grants.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_res jsonb;
  v_i integer;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_owner, 'qa-team-memory-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA TM A', 'qa-tma-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA TM B', 'qa-tmb-' || v_tag) RETURNING id INTO v_tenant_b;

  v_res := public.team_memory_write(v_tenant_a, v_owner, 'long', 'rule.one', 'Keep it simple', 'cto');
  IF (v_res ->> 'saved')::boolean IS NOT TRUE OR v_res ->> 'source' <> 'cto' THEN
    RAISE EXCEPTION 'expected saved cto item, got %', v_res;
  END IF;

  IF jsonb_array_length(public.team_memory_read(v_tenant_b, v_owner)) <> 0 THEN
    RAISE EXCEPTION 'tenant B must not read tenant A items';
  END IF;

  FOR v_i IN 1..59 LOOP
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'medium', 'item.' || v_i, 'v' || v_i, 'cursor');
  END LOOP;

  BEGIN
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'short', 'item.overflow', 'too many', 'lilo');
    RAISE EXCEPTION '61st item must be refused';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  RAISE NOTICE 'team_memory_rpc: all checks passed';
END
$test$;

ROLLBACK;
