-- Chat line sharing (20270101152000_chat_line_sharing_follows_visibility): who reads, updates and
-- shares the messages of each kind of line: private, org-wide, shared with one person, assigned,
-- the organization's own line, and a line of another organization. Synthetic data, rolled back.
BEGIN;

-- Fixture rows: the message text names the line, so a reader's result is a list of line names.
CREATE TEMP TABLE qa_lines (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid()) ON COMMIT DROP;
CREATE TEMP TABLE qa_people (name text PRIMARY KEY, id uuid NOT NULL DEFAULT gen_random_uuid()) ON COMMIT DROP;
GRANT SELECT ON qa_lines, qa_people TO authenticated;
INSERT INTO qa_lines (name) VALUES ('assigned'), ('foreign'), ('foreign_shared'), ('org'), ('organization'), ('personal'), ('private');
INSERT INTO qa_people (name) VALUES ('owner'), ('line_user'), ('member'), ('permitted'), ('campaigner'), ('outsider');

CREATE FUNCTION pg_temp.person(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM qa_people WHERE name = p_name $$;
CREATE FUNCTION pg_temp.line(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM qa_lines WHERE name = p_name $$;

-- Signs in as a person; the next statements run under their row security.
CREATE FUNCTION pg_temp.sign_in(p_name text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', pg_temp.person(p_name)::text, true);
  PERFORM set_config('role', 'authenticated', true);
END;
$$;

-- Fails unless the person reads exactly these lines' messages.
CREATE FUNCTION pg_temp.expect_lines(p_name text, p_expected text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_read text;
BEGIN
  PERFORM pg_temp.sign_in(p_name);
  SELECT COALESCE(string_agg(l.name, ',' ORDER BY l.name), '') INTO v_read
  FROM public.chat_messages m
  JOIN qa_lines l ON l.id = m.integration_id;
  PERFORM set_config('role', 'postgres', true);
  IF v_read <> p_expected THEN
    RAISE EXCEPTION '%: reads lines [%], expected [%]', p_name, v_read, p_expected;
  END IF;
END;
$$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_tenant uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_campaigner uuid;
  v_reports uuid;
  v_count integer;
  v_person text;
BEGIN
  -- ── Fixtures (as postgres) ──────────────────────────────────────────────
  INSERT INTO auth.users (id, email)
  SELECT id, 'qa-line-sharing-' || id || '@example.invalid' FROM qa_people;
  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'QA line sharing', 'qa-line-sharing-' || v_tag), (v_other, 'QA line sharing other', 'qa-line-sharing-o-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  SELECT CASE WHEN name = 'outsider' THEN v_other ELSE v_tenant END, id,
    (CASE WHEN name = 'owner' THEN 'owner' ELSE 'member' END)
  FROM qa_people;
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (pg_temp.person('owner'), 'owner', v_tenant);
  INSERT INTO public.campaigners (full_name, tenant_id) VALUES ('QA line sharing', v_tenant) RETURNING id INTO v_campaigner;
  INSERT INTO public.profiles (id, email, campaigner_id)
  VALUES (pg_temp.person('campaigner'), 'qa-line-sharing-c-' || v_tag || '@example.invalid', v_campaigner)
  ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id;

  INSERT INTO public.tenant_integrations (id, tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES
    (pg_temp.line('private'), v_tenant, 'green_api', pg_temp.person('line_user'), 'private', true),
    (pg_temp.line('org'), v_tenant, 'manus_wa', pg_temp.person('line_user'), 'org', true),
    (pg_temp.line('personal'), v_tenant, 'meta_whatsapp', pg_temp.person('line_user'), 'shared', true),
    (pg_temp.line('assigned'), v_tenant, 'manus_wa', pg_temp.person('owner'), 'private', true),
    (pg_temp.line('organization'), v_tenant, 'manus_wa', NULL, 'private', true),
    (pg_temp.line('foreign'), v_other, 'green_api', pg_temp.person('outsider'), 'org', true),
    (pg_temp.line('foreign_shared'), v_other, 'manus_wa', pg_temp.person('outsider'), 'private', true);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, connection_visibility, is_active)
  VALUES (v_tenant, 'google_analytics', pg_temp.person('line_user'), 'org', true) RETURNING id INTO v_reports;
  INSERT INTO public.integration_user_permissions (integration_id, user_id, granted_by)
  VALUES (pg_temp.line('personal'), pg_temp.person('permitted'), pg_temp.person('line_user'));
  INSERT INTO public.integration_tenant_access (integration_id, accessing_tenant_id)
  VALUES (pg_temp.line('foreign_shared'), v_tenant);
  INSERT INTO public.wa_line_assignments (tenant_id, integration_id, scope_type, scope_id, access_level)
  VALUES (v_tenant, pg_temp.line('assigned'), 'campaigner', v_campaigner, 'view');

  INSERT INTO public.chat_messages (tenant_id, provider, integration_id, connection_user_id, direction, message_text)
  SELECT v_tenant, 'manus_wa', l.id, ti.user_id, 'inbound', l.name
  FROM qa_lines l
  JOIN public.tenant_integrations ti ON ti.id = l.id;

  -- ── Who reads which line ────────────────────────────────────────────────
  PERFORM pg_temp.expect_lines('owner', 'assigned,foreign,foreign_shared,org,organization,personal,private');
  PERFORM pg_temp.expect_lines('line_user', 'foreign_shared,org,organization,personal,private');
  PERFORM pg_temp.expect_lines('member', 'foreign_shared,org,organization');
  PERFORM pg_temp.expect_lines('permitted', 'foreign_shared,org,organization,personal');
  PERFORM pg_temp.expect_lines('campaigner', 'assigned,foreign_shared,org,organization');
  PERFORM pg_temp.expect_lines('outsider', '');

  -- ── Updates reach only rows the member reads ────────────────────────────
  PERFORM pg_temp.sign_in('member');
  UPDATE public.chat_messages SET read_at = now() WHERE integration_id = pg_temp.line('private');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'member: updated % rows of a private line, expected 0', v_count;
  END IF;
  UPDATE public.chat_messages SET read_at = now() WHERE integration_id = pg_temp.line('org');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'member: marked % rows of the org line read, expected 1', v_count;
  END IF;

  -- ── Who shares a line with a person ─────────────────────────────────────
  BEGIN
    INSERT INTO public.integration_user_permissions (integration_id, user_id, granted_by)
    VALUES (pg_temp.line('private'), pg_temp.person('member'), pg_temp.person('member'));
    RAISE EXCEPTION 'member: added a permission on a line of another user';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  -- A connection that carries no chats is shared as before.
  INSERT INTO public.integration_user_permissions (integration_id, user_id, granted_by)
  VALUES (v_reports, pg_temp.person('member'), pg_temp.person('member'));
  PERFORM set_config('role', 'postgres', true);

  FOREACH v_person IN ARRAY ARRAY['line_user', 'owner'] LOOP
    PERFORM pg_temp.sign_in(v_person);
    INSERT INTO public.integration_user_permissions (integration_id, user_id, granted_by)
    VALUES (pg_temp.line('private'), pg_temp.person('member'), pg_temp.person(v_person));
    PERFORM pg_temp.expect_lines('member', 'foreign_shared,org,organization,private');

    PERFORM pg_temp.sign_in(v_person);
    DELETE FROM public.integration_user_permissions
    WHERE integration_id = pg_temp.line('private') AND user_id = pg_temp.person('member');
    PERFORM pg_temp.expect_lines('member', 'foreign_shared,org,organization');
  END LOOP;

  -- ── A line that is turned off, and a share that ends ────────────────────
  DELETE FROM public.integration_tenant_access WHERE integration_id = pg_temp.line('foreign_shared');
  UPDATE public.tenant_integrations SET is_active = false WHERE id = pg_temp.line('organization');
  PERFORM pg_temp.expect_lines('member', 'org');
END;
$test$;

SELECT 'Chat line sharing: a line is read by the people it is shared with' AS result;
ROLLBACK;
