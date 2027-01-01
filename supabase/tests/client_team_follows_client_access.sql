-- Team assignments (20270101161000_client_team_follows_client_access): who sees and edits the team
-- of a client. Two agencies, one client each, plus an SEO client; an owner, a team manager of the
-- first agency, a campaigner on the first client and an SEO worker. Synthetic data, rolled back.
BEGIN;

CREATE TEMP TABLE qa_people (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid(), campaigner_id uuid) ON COMMIT DROP;
CREATE TEMP TABLE qa_clients (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid()) ON COMMIT DROP;
GRANT SELECT ON qa_people, qa_clients TO authenticated;
INSERT INTO qa_people (name) VALUES ('owner'), ('team_manager'), ('campaigner'), ('seo'), ('colleague');
INSERT INTO qa_clients (name) VALUES ('first'), ('second'), ('tagged');

CREATE FUNCTION pg_temp.client(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM qa_clients WHERE name = p_name $$;
CREATE FUNCTION pg_temp.card(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT campaigner_id FROM qa_people WHERE name = p_name $$;

-- Signs in as a person; the next statements run under their row security.
CREATE FUNCTION pg_temp.sign_in(p_name text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', (SELECT id FROM qa_people WHERE name = p_name)::text, true);
  PERFORM set_config('role', 'authenticated', true);
END;
$$;

-- Fails unless the person sees the team of exactly these clients, and can add a colleague to,
-- change and remove them from exactly these clients.
CREATE FUNCTION pg_temp.expect_teams(p_name text, p_sees text, p_edits text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_client record;
  v_sees text;
  v_edits text[] := '{}';
  v_changed integer;
  v_removed integer;
BEGIN
  PERFORM pg_temp.sign_in(p_name);
  SELECT COALESCE(string_agg(DISTINCT c.name, ',' ORDER BY c.name), '') INTO v_sees
  FROM public.client_team ct
  JOIN qa_clients c ON c.id = ct.client_id;

  FOR v_client IN SELECT * FROM qa_clients ORDER BY name LOOP
    BEGIN
      INSERT INTO public.client_team (client_id, campaigner_id) VALUES (v_client.id, pg_temp.card('colleague'));
      v_edits := v_edits || v_client.name;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;

  UPDATE public.client_team SET notes = 'QA' WHERE campaigner_id = pg_temp.card('colleague');
  GET DIAGNOSTICS v_changed = ROW_COUNT;
  DELETE FROM public.client_team WHERE campaigner_id = pg_temp.card('colleague');
  GET DIAGNOSTICS v_removed = ROW_COUNT;
  PERFORM set_config('role', 'postgres', true);

  IF v_sees <> p_sees OR array_to_string(v_edits, ',') <> p_edits THEN
    RAISE EXCEPTION '%: sees [%] and edits [%], expected [%] and [%]',
      p_name, v_sees, array_to_string(v_edits, ','), p_sees, p_edits;
  END IF;
  IF v_changed <> cardinality(v_edits) OR v_removed <> cardinality(v_edits) THEN
    RAISE EXCEPTION '%: changed % and removed % of % rows they added', p_name, v_changed, v_removed, cardinality(v_edits);
  END IF;
END;
$$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_first uuid;
  v_second uuid;
  v_person record;
  v_card uuid;
  v_count integer;
  v_new uuid;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO public.tenants (id, name, slug) VALUES (v_tenant, 'QA client team', 'qa-client-team-' || v_tag);
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA first', v_tenant) RETURNING id INTO v_first;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA second', v_tenant) RETURNING id INTO v_second;
  FOR v_person IN SELECT * FROM qa_people LOOP
    INSERT INTO auth.users (id, email) VALUES (v_person.id, 'qa-client-team-' || v_person.id || '@example.invalid');
    INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA ' || v_person.name, v_tenant) RETURNING id INTO v_card;
    UPDATE qa_people SET campaigner_id = v_card WHERE name = v_person.name;
    INSERT INTO public.profiles (id, email, campaigner_id)
    VALUES (v_person.id, 'qa-client-team-' || v_person.id || '@example.invalid', v_card)
    ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id;
  END LOOP;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  SELECT v_tenant, id, CASE WHEN name = 'colleague' THEN 'campaigner' ELSE name END FROM qa_people;
  DELETE FROM public.user_roles WHERE user_id IN (SELECT id FROM qa_people);
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  SELECT id, (CASE WHEN name = 'colleague' THEN 'campaigner' ELSE name END)::public.app_role, v_tenant FROM qa_people;
  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  SELECT id, v_first FROM qa_people WHERE name = 'team_manager';
  INSERT INTO public.clients (id, name, agency_id, tenant_id, is_seo_client)
  VALUES
    (pg_temp.client('first'), 'QA first', v_first, v_tenant, false),
    (pg_temp.client('second'), 'QA second', v_second, v_tenant, false),
    (pg_temp.client('tagged'), 'QA tagged', v_second, v_tenant, true);
  INSERT INTO public.client_team (client_id, campaigner_id)
  SELECT c.id, pg_temp.card('owner') FROM qa_clients c;
  INSERT INTO public.client_team (client_id, campaigner_id) VALUES (pg_temp.client('first'), pg_temp.card('campaigner'));

  -- ── Who sees and edits which client's team ──────────────────────────────
  PERFORM pg_temp.expect_teams('owner', 'first,second,tagged', 'first,second,tagged');
  PERFORM pg_temp.expect_teams('team_manager', 'first', 'first');
  PERFORM pg_temp.expect_teams('campaigner', 'first', 'first');
  PERFORM pg_temp.expect_teams('seo', 'tagged', 'tagged');

  -- ── A row can't move to a client outside the member's access ────────────
  PERFORM pg_temp.sign_in('campaigner');
  BEGIN
    UPDATE public.client_team SET client_id = pg_temp.client('second')
    WHERE client_id = pg_temp.client('first') AND campaigner_id = pg_temp.card('campaigner');
    RAISE EXCEPTION 'campaigner: moved their row to another client';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- ── Opening a client still assigns its creator ──────────────────────────
  v_new := public.create_client_with_assignment(v_tenant, v_second, 'QA opened by a campaigner');
  SELECT count(*) INTO v_count FROM public.client_team WHERE client_id = v_new AND campaigner_id = pg_temp.card('campaigner');
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'campaigner: % team rows on the client they opened, expected 1', v_count;
  END IF;
  PERFORM set_config('role', 'postgres', true);
END;
$test$;

SELECT 'Client team: a client''s team is seen and edited by people with access to the client' AS result;
ROLLBACK;
