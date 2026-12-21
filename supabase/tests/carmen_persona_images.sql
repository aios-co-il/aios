-- Character pictures (20261221120000_carmen_persona_images): a character's
-- picture and skins sit in its own org's folder only; members cannot read or write the
-- generation log or call the cap function; the cap counts per org and kind.
-- Synthetic users and tenants inside one transaction that is rolled back.
BEGIN;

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
  v_me uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_persona uuid;
  v_claims boolean[];
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_me, 'qa-persona-img-' || v_me || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-pi-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-pi-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (v_own, v_me, 'member');

  PERFORM pg_temp.qa_sign_in(v_me);
  SET LOCAL ROLE authenticated;

  -- My own character takes a picture from my org's character folder.
  INSERT INTO public.carmen_personas (tenant_id, owner_user_id, display_name, look, image_path)
  VALUES (v_own, v_me, 'דמות', 'character', v_own || '/agent-avatars/personas/drafts/a.png')
  RETURNING id INTO v_persona;

  -- A picture from another org's folder, or outside the character folder, is refused.
  BEGIN
    UPDATE public.carmen_personas
    SET image_path = v_other || '/agent-avatars/personas/drafts/a.png'
    WHERE id = v_persona;
    RAISE EXCEPTION 'member: another org''s picture must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.carmen_personas
    SET image_path = v_own || '/invoices/a.png'
    WHERE id = v_persona;
    RAISE EXCEPTION 'member: a picture outside the character folder must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Skin pictures follow the same rule, whoever writes them.
  UPDATE public.carmen_personas
  SET skin_paths = jsonb_build_object('cfo', v_own || '/agent-avatars/personas/p/cfo.png')
  WHERE id = v_persona;
  BEGIN
    UPDATE public.carmen_personas
    SET skin_paths = jsonb_build_object('cfo', v_other || '/agent-avatars/personas/p/cfo.png')
    WHERE id = v_persona;
    RAISE EXCEPTION 'member: a skin from another org''s folder must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.carmen_personas
    SET skin_paths = jsonb_build_object('cfo', v_own || '/agent-avatars/personas/../../x.png')
    WHERE id = v_persona;
    RAISE EXCEPTION 'member: a skin path that climbs out of the folder must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- The generation log and the cap are the server's alone.
  BEGIN
    PERFORM 1 FROM public.carmen_persona_image_runs;
    RAISE EXCEPTION 'member: reading the generation log must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.claim_carmen_persona_image_run(v_own, v_me, 'skins', 100);
    RAISE EXCEPTION 'member: claiming a generation must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- The cap counts per org and kind: two of two, then no more; the other org is apart.
  SET LOCAL ROLE service_role;
  v_claims := ARRAY[
    public.claim_carmen_persona_image_run(v_own, v_me, 'skins', 2),
    public.claim_carmen_persona_image_run(v_own, v_me, 'skins', 2),
    public.claim_carmen_persona_image_run(v_own, v_me, 'skins', 2),
    public.claim_carmen_persona_image_run(v_own, v_me, 'draft', 2),
    public.claim_carmen_persona_image_run(v_other, NULL, 'skins', 2)
  ];
  RESET ROLE;
  IF v_claims <> ARRAY[true, true, false, true, true] THEN
    RAISE EXCEPTION 'cap: expected {t,t,f,t,t}, got %', v_claims;
  END IF;
END
$test$;
SELECT 'Carmen persona images: own-org folder only, log and cap server-only, cap per org and kind' AS result;
ROLLBACK;
