-- AIOS × Claude memory per member (20261224100000_claude_byo_memory_per_user): two members of
-- an org keep their own note under the same key, one member still has one note per key, and
-- signed-in members read no notes through the API. Rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_dani uuid := gen_random_uuid();
  v_raya uuid := gen_random_uuid();
  v_tenant uuid;
  v_rows integer;
  v_failed boolean := false;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-memory-' || u || '@example.invalid' FROM unnest(ARRAY[v_dani, v_raya]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK memory', 'qa-byo-memory-' || v_tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_tenant, v_dani, 'owner'),
    (v_tenant, v_raya, 'owner');

  -- The same key for two members: refused by the old one-per-org index.
  INSERT INTO public.tenant_pa_memory (tenant_id, user_id, key, content) VALUES
    (v_tenant, v_dani, 'preferences', 'dani'),
    (v_tenant, v_raya, 'preferences', 'raya');

  -- The connector's upsert replaces only the member's own note.
  INSERT INTO public.tenant_pa_memory (tenant_id, user_id, key, content)
  VALUES (v_tenant, v_dani, 'preferences', 'dani new')
  ON CONFLICT (tenant_id, user_id, key) DO UPDATE SET content = EXCLUDED.content;
  SELECT count(*) INTO v_rows FROM public.tenant_pa_memory
  WHERE tenant_id = v_tenant
    AND ((user_id = v_dani AND content = 'dani new') OR (user_id = v_raya AND content = 'raya'));
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'a member''s write must leave the other member''s note alone';
  END IF;

  BEGIN
    INSERT INTO public.tenant_pa_memory (tenant_id, user_id, key) VALUES (v_tenant, v_dani, 'preferences');
  EXCEPTION WHEN unique_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'one member must have one note per key';
  END IF;

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_raya, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_pa_memory WHERE tenant_id = v_tenant;
  RESET ROLE;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'a member must not read notes outside the connector, saw %', v_rows;
  END IF;
END;
$test$;

ROLLBACK;
