-- AIOS × Claude stage 0 (20261207000000_claude_byo_stage0): only the service role fires a
-- routine, a fire needs the org's claude_byo_enabled switch, a link names only claude_fire_*
-- Vault secrets, and a super admin never sees another org's links. Synthetic users and
-- tenants inside one transaction that is rolled back; no request leaves the database.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_member uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_link uuid;
  v_rows integer;
  v_failed boolean;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_member, 'qa-claude-byo-' || v_member || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-byo-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_own, v_member, 'member');

  -- A link can only name claude_fire_* Vault secrets.
  v_failed := false;
  BEGIN
    INSERT INTO public.tenant_claude_links (tenant_id, user_id, label, fire_url_secret, fire_token_secret)
    VALUES (v_own, v_member, 'PA', 'openai_api_key', 'claude_fire_token_qa');
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a link must not name a Vault secret outside claude_fire_url_*';
  END IF;

  INSERT INTO public.tenant_claude_links (tenant_id, user_id, label, fire_url_secret, fire_token_secret)
  VALUES (v_other, v_member, 'PA', 'claude_fire_url_qa_' || v_tag, 'claude_fire_token_qa_' || v_tag)
  RETURNING id INTO v_link;

  -- With the switch off (no settings row), the fire is refused before any request.
  v_failed := false;
  BEGIN
    PERFORM public.claude_routine_fire(v_link, 'שלום', 'test');
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%claude_byo_enabled is off%';
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a fire must be refused while claude_byo_enabled is off';
  END IF;

  -- With the switch on but no Vault secrets, the fire is refused and nothing is logged.
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_other, true);
  v_failed := false;
  BEGIN
    PERFORM public.claude_routine_fire(v_link, 'שלום', 'test');
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%Vault secret missing%';
  END;
  SELECT count(*) INTO v_rows FROM public.claude_fire_log WHERE link_id = v_link;
  IF NOT v_failed OR v_rows <> 0 THEN
    RAISE EXCEPTION 'a fire without Vault secrets must be refused and log nothing';
  END IF;

  -- Signed-in users cannot fire or collect, and a member sees no links.
  IF has_function_privilege('authenticated', 'public.claude_routine_fire(uuid, text, text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.claude_routine_fire(uuid, text, text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_fire_log_collect()', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may fire a routine or collect results';
  END IF;

  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_links;
  RESET ROLE;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: must not read Claude links, saw %', v_rows;
  END IF;

  -- A member reads their own org's switch and not another org's.
  INSERT INTO public.tenant_claude_settings (tenant_id) VALUES (v_own);
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_settings;
  RESET ROLE;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'member: must read exactly their org''s switch, saw %', v_rows;
  END IF;
END;
$test$;

ROLLBACK;
