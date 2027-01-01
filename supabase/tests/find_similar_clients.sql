-- find_similar_clients / similar_client_exists: what matches, and what a campaigner learns.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
$fn$;

DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_t_a uuid;
  v_t_b uuid;
  v_owner uuid := gen_random_uuid();
  v_campaigner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_card uuid;
  v_agency_a uuid;
  v_agency_b uuid;
  v_mine uuid;
  v_hidden uuid;
  v_found uuid[];
  v_exists boolean;
  v_case record;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA similar A', 'qa-similar-a-' || v_tag) RETURNING id INTO v_t_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA similar B', 'qa-similar-b-' || v_tag) RETURNING id INTO v_t_b;

  INSERT INTO public.campaigners (full_name, tenant_id)
  VALUES ('QA similar campaigner', v_t_a) RETURNING id INTO v_card;
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-similar-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_campaigner, v_member]) AS u;
  INSERT INTO public.profiles (id, email)
  SELECT u, 'qa-similar-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_campaigner, v_member]) AS u
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_t_a, v_owner, 'owner'),
    (v_t_a, v_campaigner, 'campaigner'),
    (v_t_a, v_member, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_owner, 'owner', v_t_a),
    (v_campaigner, 'campaigner', v_t_a)
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_owner, v_t_a), (v_campaigner, v_t_a), (v_member, v_t_a);
  UPDATE public.profiles SET campaigner_id = v_card WHERE id = v_campaigner;

  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA similar agency A', v_t_a) RETURNING id INTO v_agency_a;
  INSERT INTO public.agencies (name, tenant_id)
  VALUES ('QA similar agency B', v_t_b) RETURNING id INTO v_agency_b;

  INSERT INTO public.clients (name, phone, email, tenant_id, agency_id)
  VALUES ('כהן ובניו בע"מ', '050-123 4567', 'Info@Cohen.example', v_t_a, v_agency_a)
  RETURNING id INTO v_hidden;
  INSERT INTO public.clients (name, phone, tenant_id, agency_id)
  VALUES ('Mine', '000', v_t_a, v_agency_a) RETURNING id INTO v_mine;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_mine, v_card);
  INSERT INTO public.clients (name, phone, tenant_id, agency_id)
  VALUES ('Elsewhere', '0529999999', v_t_b, v_agency_b);

  -- What counts as similar, read by the owner, who sees every client.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  FOR v_case IN
    SELECT * FROM (VALUES
      ('same name, other spacing and quotes', 'כהן  ובניו בע״מ', NULL, NULL, true),
      ('same phone in another form', 'Other', '+972501234567', NULL, true),
      ('same email in another case', 'Other', NULL, ' info@cohen.EXAMPLE', true),
      ('part of the name', 'כהן', NULL, NULL, false),
      ('nothing in common', 'Other', '0507654321', 'x@y.example', false),
      ('a name of punctuation only', '---', NULL, NULL, false)
    ) AS t (label, name, phone, email, matches)
  LOOP
    SELECT array_agg(s.id) INTO v_found
    FROM public.find_similar_clients(v_t_a, v_case.name, v_case.phone, v_case.email) AS s;
    IF v_found IS DISTINCT FROM (CASE WHEN v_case.matches THEN ARRAY[v_hidden] END) THEN
      RAISE EXCEPTION '%: found %', v_case.label, v_found;
    END IF;
  END LOOP;

  -- A placeholder phone matches nobody.
  IF EXISTS (SELECT 1 FROM public.find_similar_clients(v_t_a, 'Other', '000')) THEN
    RAISE EXCEPTION 'a placeholder phone must not match';
  END IF;

  -- Another organization's client is neither listed nor hinted at.
  IF EXISTS (SELECT 1 FROM public.find_similar_clients(v_t_b, 'Elsewhere'))
    OR public.similar_client_exists(v_t_a, 'Elsewhere', '0529999999') THEN
    RAISE EXCEPTION 'another organization''s client leaked';
  END IF;
  BEGIN
    PERFORM public.similar_client_exists(v_t_b, 'Elsewhere');
    RAISE EXCEPTION 'QA: must refuse another organization';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'QA:%' THEN RAISE; END IF;
  END;
  RESET ROLE;

  -- A campaigner reads their own match, and learns only that the other exists.
  PERFORM pg_temp.qa_sign_in(v_campaigner);
  SET LOCAL ROLE authenticated;
  SELECT array_agg(s.id) INTO v_found FROM public.find_similar_clients(v_t_a, 'mine') AS s;
  v_exists := public.similar_client_exists(v_t_a, 'mine', NULL, NULL, v_found);
  IF v_found IS DISTINCT FROM ARRAY[v_mine] OR v_exists THEN
    RAISE EXCEPTION 'own client: found %, another %', v_found, v_exists;
  END IF;
  SELECT array_agg(s.id) INTO v_found
  FROM public.find_similar_clients(v_t_a, 'Other', '0501234567') AS s;
  v_exists := public.similar_client_exists(v_t_a, 'Other', '0501234567', NULL, v_found);
  IF v_found IS NOT NULL OR v_exists IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'unassigned client: found %, exists %', v_found, v_exists;
  END IF;
  RESET ROLE;

  -- A member who may not open clients gets no answer.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.similar_client_exists(v_t_a, 'Other', '0501234567');
    RAISE EXCEPTION 'QA: must refuse a member without a role';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'QA:%' THEN RAISE; END IF;
  END;
  RESET ROLE;

  -- Nobody signed out may ask.
  IF has_function_privilege('anon', 'public.find_similar_clients(uuid, text, text, text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.similar_client_exists(uuid, text, text, text, uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute the similar-client checks';
  END IF;
END;
$test$;

ROLLBACK;
