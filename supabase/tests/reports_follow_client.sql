-- Reports follow their client (20270101094000_reports_follow_client): a
-- client's move to another agency moves its tables and dashboards; SEO staff
-- of two organizations open the SEO client's report while either is open; an
-- SEO user of the sharing organization only, a user of an unrelated one and an
-- SEO user who left get nothing. Synthetic rows, rolled back.
BEGIN;

-- Signs in as the user and opens the organization.
CREATE FUNCTION pg_temp.qa_open(p_user uuid, p_tenant uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (p_user, p_tenant)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = excluded.tenant_id;
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

CREATE TEMP TABLE qa_ids (key text PRIMARY KEY, id uuid) ON COMMIT DROP;
GRANT SELECT ON qa_ids TO authenticated;

-- What the signed-in user reads of the SEO client's report, and of the
-- untagged client beside it, as "client,table,records,dashboard,plain client".
CREATE FUNCTION pg_temp.qa_seen()
RETURNS text
LANGUAGE sql
AS $fn$
  SELECT concat_ws(',',
    (SELECT count(*) FROM public.clients c JOIN qa_ids q ON q.id = c.id AND q.key = 'client'),
    (SELECT count(*) FROM public.crm_tables t JOIN qa_ids q ON q.id = t.id AND q.key = 'table'),
    (SELECT count(*) FROM public.crm_records r JOIN qa_ids q ON q.id = r.table_id AND q.key = 'table'),
    (SELECT count(*) FROM public.crm_dashboards d JOIN qa_ids q ON q.id = d.id AND q.key = 'dashboard'),
    (SELECT count(*) FROM public.clients c JOIN qa_ids q ON q.id = c.id AND q.key = 'plain'));
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_home uuid;      -- owns both agencies and the clients
  v_partner uuid;   -- the first agency is shared with it
  v_stranger uuid;  -- unrelated organization
  v_both uuid := gen_random_uuid();      -- SEO in home and partner
  v_partner_seo uuid := gen_random_uuid();
  v_stranger_seo uuid := gen_random_uuid();
  v_left uuid := gen_random_uuid();      -- SEO role row in home, no membership
  v_owner uuid := gen_random_uuid();     -- owner in home
  v_shared uuid;
  v_private uuid;
  v_client uuid;
  v_plain uuid;
  v_table uuid;
  v_dashboard uuid;
  v_seen text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-reports-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_both, v_partner_seo, v_stranger_seo, v_left, v_owner]) AS u;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK home', 'qa-home-' || v_tag) RETURNING id INTO v_home;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK partner', 'qa-partner-' || v_tag) RETURNING id INTO v_partner;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK stranger', 'qa-stranger-' || v_tag) RETURNING id INTO v_stranger;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_home, v_both, 'seo'),
    (v_partner, v_both, 'member'),
    (v_partner, v_partner_seo, 'seo'),
    (v_partner, v_left, 'seo'),
    (v_stranger, v_stranger_seo, 'seo'),
    (v_home, v_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_both, 'seo', v_home),
    (v_both, 'seo', v_partner),
    (v_partner_seo, 'seo', v_partner),
    (v_left, 'seo', v_partner),
    (v_left, 'seo', v_home),
    (v_stranger_seo, 'seo', v_stranger),
    (v_owner, 'owner', v_home);

  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK shared', v_home) RETURNING id INTO v_shared;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK private', v_home) RETURNING id INTO v_private;
  INSERT INTO public.agency_tenant_access (agency_id, source_tenant_id, accessing_tenant_id)
  VALUES (v_shared, v_home, v_partner);
  INSERT INTO public.clients (name, tenant_id, agency_id, is_seo_client)
  VALUES ('QA ROLLBACK seo', v_home, v_shared, true) RETURNING id INTO v_client;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA ROLLBACK plain', v_home, v_shared) RETURNING id INTO v_plain;
  INSERT INTO public.crm_tables (tenant_id, name, slug, client_id, agency_id, integration_type)
  VALUES (v_home, 'QA', 'qa-' || v_tag, v_client, v_shared, 'google_analytics') RETURNING id INTO v_table;
  INSERT INTO public.crm_records (tenant_id, table_id, agency_id, data)
  VALUES (v_home, v_table, v_shared, '{}'::jsonb);
  INSERT INTO public.crm_dashboards (tenant_id, name, client_id, agency_id)
  VALUES (v_home, 'QA', v_client, v_shared) RETURNING id INTO v_dashboard;
  INSERT INTO qa_ids VALUES
    ('client', v_client), ('table', v_table), ('dashboard', v_dashboard), ('plain', v_plain);

  -- Before the move the partner's SEO user opens the shared agency's report.
  PERFORM pg_temp.qa_open(v_partner_seo, v_partner);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  RESET ROLE;
  IF v_seen <> '1,1,1,1,0' THEN
    RAISE EXCEPTION 'partner SEO before the move: %', v_seen;
  END IF;

  UPDATE public.clients SET agency_id = v_private WHERE id IN (v_client, v_plain);

  IF (SELECT agency_id FROM public.crm_tables WHERE id = v_table) IS DISTINCT FROM v_private
    OR (SELECT agency_id FROM public.crm_dashboards WHERE id = v_dashboard) IS DISTINCT FROM v_private THEN
    RAISE EXCEPTION 'the report must move with its client';
  END IF;

  -- SEO in both organizations, with the partner open: everything but the
  -- stored rows, which crm-records serves after user_can_access_crm_table.
  PERFORM pg_temp.qa_open(v_both, v_partner);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  RESET ROLE;
  IF v_seen <> '1,1,0,1,0' THEN
    RAISE EXCEPTION 'SEO of both, partner open: %', v_seen;
  END IF;
  IF NOT public.user_can_access_crm_table(v_both, v_table) THEN
    RAISE EXCEPTION 'SEO of both must open the report data';
  END IF;
  IF NOT (v_client = ANY (public.get_user_client_ids(v_both)))
    OR v_plain = ANY (public.get_user_client_ids(v_both)) THEN
    RAISE EXCEPTION 'SEO of both: the client list must hold the SEO client only';
  END IF;

  PERFORM pg_temp.qa_open(v_both, v_home);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  RESET ROLE;
  IF v_seen <> '1,1,1,1,0' THEN
    RAISE EXCEPTION 'SEO of both, home open: %', v_seen;
  END IF;

  -- Without permission to the client: no row and no data.
  PERFORM pg_temp.qa_open(v_partner_seo, v_partner);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  RESET ROLE;
  IF v_seen <> '0,0,0,0,0' OR public.user_can_access_crm_table(v_partner_seo, v_table) THEN
    RAISE EXCEPTION 'partner SEO after the move: %', v_seen;
  END IF;

  PERFORM pg_temp.qa_open(v_left, v_partner);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  RESET ROLE;
  IF v_seen <> '0,0,0,0,0' OR public.user_can_access_crm_table(v_left, v_table) THEN
    RAISE EXCEPTION 'SEO who left the organization: %', v_seen;
  END IF;

  PERFORM pg_temp.qa_open(v_stranger_seo, v_stranger);
  SET LOCAL ROLE authenticated;
  v_seen := pg_temp.qa_seen();
  -- Asking about somebody else answers nothing.
  IF cardinality(public.user_seo_tenant_ids(v_both)) > 0
    OR cardinality(public.user_seo_shared_agency_ids(v_both)) > 0 THEN
    RAISE EXCEPTION 'a user must not learn another user''s SEO role';
  END IF;
  RESET ROLE;
  IF v_seen <> '0,0,0,0,0' OR public.user_can_access_crm_table(v_stranger_seo, v_table) THEN
    RAISE EXCEPTION 'SEO of an unrelated organization: %', v_seen;
  END IF;

  -- The table row sits in another organization: who may open the client reads it.
  UPDATE public.crm_tables SET tenant_id = v_partner WHERE id = v_table;
  PERFORM pg_temp.qa_open(v_owner, v_home);
  SET LOCAL ROLE authenticated;
  v_seen := (SELECT count(*)::text FROM public.crm_tables WHERE id = v_table);
  RESET ROLE;
  IF v_seen <> '1' THEN
    RAISE EXCEPTION 'the client''s owner must read its report filed in another organization';
  END IF;

  IF has_function_privilege('anon', 'public.user_seo_tenant_ids(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.user_seo_shared_agency_ids(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.report_agency_shared_with_caller(uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.move_reports_with_client()', 'EXECUTE') THEN
    RAISE EXCEPTION 'the new functions must stay closed to callers that do not need them';
  END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'Reports follow their client: move, SEO of both, partner, left, stranger and owner passed' AS result;
ROLLBACK;
