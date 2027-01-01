-- One-off merge of duplicate clients (20270101103000_merge_duplicate_dmm_clients):
-- runs the migration file itself (\ir) twice over synthetic cards that carry
-- five of its id pairs, and expects
--   * a pair with nothing in the way: rows moved, log copied with its author
--     date, empty details filled, team not moved, duplicate deleted;
--   * a pair with a row another tenant's check keeps: that row stays, the
--     duplicate is ended and marked, its second report on the same Meta account
--     moves and is switched off;
--   * every touched row archived as it was, and the second run changes nothing;
--   * a pair in another organization is left alone;
--   * a pair with an automatic-send setting is left whole;
--   * a memory that names the duplicate by a text id keeps it from deletion;
--   * an SEO work item held by its program stays and does not stop the run;
--   * no outgoing request is queued, though a task insert here queues one;
--   * fixtures/undo_merge_duplicate_dmm_clients.sql brings every row back.
BEGIN;

INSERT INTO public.tenants (id, name, slug) VALUES
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'QA merge', 'qa-merge'),
  ('00000000-0000-4000-8000-0000000000f1', 'QA merge other', 'qa-merge-other')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.agencies (id, tenant_id, name) VALUES
  ('00000000-0000-4000-8000-0000000000a1', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'QA keep agency'),
  ('00000000-0000-4000-8000-0000000000a2', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'QA duplicate agency'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000f1', 'QA other agency');

INSERT INTO public.clients (id, tenant_id, agency_id, name, phone, retainer, status) VALUES
  ('6536297c-b6d1-478a-8804-78da55d8d283', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a2', 'QA clean dup', 'qa-phone', 900, 'active'),
  ('c119106b-ab3d-4df8-bc42-9917ec0174c9', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a1', 'QA clean keep', NULL, 500, 'active'),
  ('1916c90c-916c-40a4-b2ad-1fe910da4f87', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a2', 'QA held dup', NULL, NULL, 'active'),
  ('de6e6082-36b7-4330-aeb4-1157712a0881', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a1', 'QA held keep', NULL, NULL, 'active'),
  ('da7aa94f-2db2-445a-b042-00eb6c9b270b', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a3', 'QA other dup', NULL, NULL, 'active'),
  ('5e0067c2-0043-4d7b-b2b3-d01572bdca9d', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a3', 'QA other keep', NULL, NULL, 'active');

INSERT INTO public.clients (id, tenant_id, agency_id, name, status) VALUES
  ('e38bbe78-bf77-4f22-ba48-a0fef7a91640', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a2', 'QA send dup', 'active'),
  ('9c7b8b68-251a-4ae7-8e62-511e1b18b1ef', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a1', 'QA send keep', 'active');
INSERT INTO public.client_auto_send_opt_ins (client_id, tenant_id, send_kind, target) VALUES
  ('e38bbe78-bf77-4f22-ba48-a0fef7a91640', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'lead_alert', 'email');

INSERT INTO public.clients (id, tenant_id, agency_id, name, status) VALUES
  ('a93f8f40-dd24-49ff-8bb6-cc9788946647', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a2', 'QA memory dup', 'active'),
  ('4af1d93a-3fd1-4235-8f9c-78bafadc42aa', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a1', 'QA memory keep', 'active');
INSERT INTO public.ai_agents (id, tenant_id, name) VALUES
  ('00000000-0000-4000-8000-0000000000f3', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'QA agent');
INSERT INTO public.agent_memory (tenant_id, agent_id, title, entity_type, entity_id) VALUES
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000f3', 'qa memory', 'client', 'a93f8f40-dd24-49ff-8bb6-cc9788946647');

-- With these the task worker trigger really queues a request (rolled back).
SELECT vault.create_secret(s.val, s.name)
FROM (VALUES ('http://127.0.0.1:9', 'project_url'), ('qa', 'task_worker_anon_key')) AS s (val, name)
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets AS v WHERE v.name = s.name);
CREATE TEMP TABLE qa_queue ON COMMIT DROP AS
SELECT 'start' AS at, count(*) AS n FROM net.http_request_queue;

INSERT INTO public.campaigners (id, tenant_id, full_name) VALUES
  ('00000000-0000-4000-8000-0000000000b1', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'QA campaigner');
INSERT INTO public.client_team (client_id, campaigner_id) VALUES
  ('6536297c-b6d1-478a-8804-78da55d8d283', '00000000-0000-4000-8000-0000000000b1');

INSERT INTO public.client_updates (client_id, tenant_id, content, created_at) VALUES
  ('6536297c-b6d1-478a-8804-78da55d8d283', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'qa update', '2026-11-02 10:00+00');
INSERT INTO public.communication_logs (id, tenant_id, client_id) VALUES
  ('00000000-0000-4000-8000-0000000000c1', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '6536297c-b6d1-478a-8804-78da55d8d283');
INSERT INTO public.tasks (id, tenant_id, agency_id, client_id, title) VALUES
  ('00000000-0000-4000-8000-0000000000c2', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000a2', '6536297c-b6d1-478a-8804-78da55d8d283', 'qa task');
INSERT INTO public.campaign_alerts (id, tenant_id, client_id, campaign_id, alert_type) VALUES
  ('00000000-0000-4000-8000-0000000000c3', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '6536297c-b6d1-478a-8804-78da55d8d283', 'qa', 'qa');

INSERT INTO public.crm_tables (id, tenant_id, client_id, name, slug, integration_type, integration_settings) VALUES
  ('00000000-0000-4000-8000-0000000000d1', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '1916c90c-916c-40a4-b2ad-1fe910da4f87', 'qa dup', 'qa-merge-dup', 'facebook_insights', '{"ad_account_id": "act_1"}'),
  ('00000000-0000-4000-8000-0000000000d2', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'de6e6082-36b7-4330-aeb4-1157712a0881', 'qa keep', 'qa-merge-keep', 'facebook_insights', '{"ad_account_id": "act_1"}');
-- A second site of the same client: its report moves and stays on, and the
-- card keeps its own site.
INSERT INTO public.crm_tables (id, tenant_id, client_id, name, slug, integration_type, integration_settings) VALUES
  ('00000000-0000-4000-8000-0000000000d3', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '6536297c-b6d1-478a-8804-78da55d8d283', 'qa site 2', 'qa-merge-site-2', 'ahrefs', '{"domain": "two.example"}');
UPDATE public.clients SET ahrefs_domain = 'one.example' WHERE id = 'c119106b-ab3d-4df8-bc42-9917ec0174c9';
INSERT INTO public.seo_monthly_updates (tenant_id, client_id, month, status) VALUES
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', '1916c90c-916c-40a4-b2ad-1fe910da4f87', '2026-08-01', 'stable'),
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', '1916c90c-916c-40a4-b2ad-1fe910da4f87', '2026-09-01', 'stable'),
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', 'de6e6082-36b7-4330-aeb4-1157712a0881', '2026-09-01', 'stable');

INSERT INTO public.marketing_work_items (id, tenant_id, client_id) VALUES
  ('00000000-0000-4000-8000-0000000000f2', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '1916c90c-916c-40a4-b2ad-1fe910da4f87');
INSERT INTO public.seo_geo_programs (tenant_id, client_id, work_item_id) VALUES
  ('6ad8f321-25db-4a04-8e44-e57a7c8961b2', '1916c90c-916c-40a4-b2ad-1fe910da4f87', '00000000-0000-4000-8000-0000000000f2');
INSERT INTO public.campaign_pulse_snapshots (id, tenant_id, client_id, status) VALUES
  ('00000000-0000-4000-8000-0000000000c4', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '6536297c-b6d1-478a-8804-78da55d8d283', 'healthy');

-- The article was linked while its tenant still shared the client's agency:
-- grant the share, link it, take the share back.
INSERT INTO public.agency_tenant_access (agency_id, source_tenant_id, accessing_tenant_id, access_level) VALUES
  ('00000000-0000-4000-8000-0000000000a2', '6ad8f321-25db-4a04-8e44-e57a7c8961b2', '00000000-0000-4000-8000-0000000000f1', 'read_write');
INSERT INTO public.publishing_articles (id, tenant_id, client_id, primary_keyword) VALUES
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000f1', '1916c90c-916c-40a4-b2ad-1fe910da4f87', 'qa');
DELETE FROM public.agency_tenant_access WHERE agency_id = '00000000-0000-4000-8000-0000000000a2';

-- Every row as it was, to compare after the undo.
CREATE FUNCTION pg_temp.qa_state() RETURNS TABLE (tbl text, id text, data jsonb)
LANGUAGE plpgsql AS $state$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients', 'client_team', 'client_updates', 'communication_logs', 'tasks', 'campaign_alerts',
    'campaign_pulse_snapshots', 'crm_tables', 'seo_monthly_updates', 'publishing_articles',
    'agent_memory', 'client_auto_send_opt_ins', 'marketing_work_items', 'seo_geo_programs'
  ] LOOP
    RETURN QUERY EXECUTE format(
      'SELECT %L::text, coalesce(to_jsonb(x) ->> ''id'', to_jsonb(x) ->> ''client_id''),
         to_jsonb(x) - ''updated_at'' - ''campaign_active_changed_at'' - ''campaign_active_changed_via''
       FROM public.%I AS x', t, t);
  END LOOP;
END
$state$;
CREATE TEMP TABLE qa_before ON COMMIT DROP AS SELECT * FROM pg_temp.qa_state();
INSERT INTO qa_queue SELECT 'before', count(*) FROM net.http_request_queue;

\ir ../migrations/20270101103000_merge_duplicate_dmm_clients.sql
\ir ../migrations/20270101103000_merge_duplicate_dmm_clients.sql
INSERT INTO qa_queue SELECT 'after', count(*) FROM net.http_request_queue;

DO $test$
DECLARE
  c_clean_dup constant uuid := '6536297c-b6d1-478a-8804-78da55d8d283';
  c_clean_keep constant uuid := 'c119106b-ab3d-4df8-bc42-9917ec0174c9';
  c_held_dup constant uuid := '1916c90c-916c-40a4-b2ad-1fe910da4f87';
  c_held_keep constant uuid := 'de6e6082-36b7-4330-aeb4-1157712a0881';
  v_count integer;
  v_card public.clients%ROWTYPE;
BEGIN
  -- The clean pair.
  IF EXISTS (SELECT 1 FROM public.clients WHERE id = c_clean_dup) THEN
    RAISE EXCEPTION 'merge: a duplicate with nothing left on it was not deleted';
  END IF;
  SELECT
    (SELECT count(*) FROM public.communication_logs WHERE client_id = c_clean_keep)
    + (SELECT count(*) FROM public.tasks WHERE client_id = c_clean_keep AND agency_id = '00000000-0000-4000-8000-0000000000a1')
    + (SELECT count(*) FROM public.campaign_alerts WHERE client_id = c_clean_keep)
  INTO v_count;
  IF v_count <> 3 THEN
    RAISE EXCEPTION 'merge: expected 3 moved rows, found %', v_count;
  END IF;
  SELECT count(*) INTO v_count
  FROM public.client_updates
  WHERE client_id = c_clean_keep
    AND content = 'qa update'
    AND created_at = '2026-11-02 10:00+00';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'merge: expected the update copied once with its date, found %', v_count;
  END IF;
  SELECT * INTO v_card FROM public.clients WHERE id = c_clean_keep;
  IF v_card.phone IS DISTINCT FROM 'qa-phone' OR v_card.retainer <> 500
    OR v_card.ahrefs_domain IS DISTINCT FROM 'one.example' THEN
    RAISE EXCEPTION 'merge: an empty detail was not filled, or a filled one was overwritten';
  END IF;
  IF EXISTS (SELECT 1 FROM public.client_team WHERE client_id = c_clean_keep) THEN
    RAISE EXCEPTION 'merge: a team assignment moved, which gives access';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.crm_tables
    WHERE id = '00000000-0000-4000-8000-0000000000d3' AND client_id = c_clean_keep AND campaign_active
  ) THEN
    RAISE EXCEPTION 'merge: a report on another account must move and stay on';
  END IF;

  -- The held pair.
  SELECT * INTO v_card FROM public.clients WHERE id = c_held_dup;
  IF v_card.status::text IS DISTINCT FROM 'ended' OR v_card.name <> 'QA held dup (כפול, אוחד)' THEN
    RAISE EXCEPTION 'merge: a duplicate that still holds rows must be ended and marked once';
  END IF;
  IF (SELECT client_id FROM public.publishing_articles WHERE id = '00000000-0000-4000-8000-0000000000e1') <> c_held_dup THEN
    RAISE EXCEPTION 'merge: an article moved past the tenant check';
  END IF;
  SELECT count(*) INTO v_count FROM public.seo_monthly_updates WHERE client_id = c_held_keep;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'merge: expected 2 SEO months on the card that stays, found %', v_count;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.crm_tables
    WHERE id = '00000000-0000-4000-8000-0000000000d1'
      AND client_id = c_held_keep
      AND agency_id = '00000000-0000-4000-8000-0000000000a1'
      AND NOT campaign_active
  ) OR NOT (SELECT campaign_active FROM public.crm_tables WHERE id = '00000000-0000-4000-8000-0000000000d2') THEN
    RAISE EXCEPTION 'merge: the second report on one Meta account must move, take the agency and be off';
  END IF;

  -- Backup, and the other organization.
  SELECT count(*) INTO v_count
  FROM archive.orphan_rows
  WHERE reason = 'dmm_duplicate_merge'
    AND ("row" ->> 'client_id' = c_clean_dup::text OR row_id IN (c_clean_dup, c_clean_keep));
  IF v_count <> 9 THEN
    RAISE EXCEPTION 'merge: expected 9 archived rows for the clean pair, found %', v_count;
  END IF;
  SELECT count(*) INTO v_count
  FROM public.clients
  WHERE id IN ('da7aa94f-2db2-445a-b042-00eb6c9b270b', '5e0067c2-0043-4d7b-b2b3-d01572bdca9d');
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'merge: a pair of another organization was touched';
  END IF;

  IF (SELECT client_id FROM public.marketing_work_items WHERE id = '00000000-0000-4000-8000-0000000000f2') <> c_held_dup THEN
    RAISE EXCEPTION 'merge: a work item was split from its SEO program';
  END IF;

  IF (SELECT name FROM public.clients WHERE id = 'a93f8f40-dd24-49ff-8bb6-cc9788946647') IS DISTINCT FROM 'QA memory dup (כפול, אוחד)' THEN
    RAISE EXCEPTION 'merge: a duplicate that a memory names was deleted or left unmarked';
  END IF;

  -- Sending.
  IF EXISTS (SELECT 1 FROM public.clients WHERE id = 'e38bbe78-bf77-4f22-ba48-a0fef7a91640' AND name <> 'QA send dup') THEN
    RAISE EXCEPTION 'merge: a card with a sending setting was marked, and its name goes into what is sent';
  END IF;
  IF (SELECT count(*) FROM public.client_auto_send_opt_ins WHERE client_id = 'e38bbe78-bf77-4f22-ba48-a0fef7a91640') <> 1
    OR EXISTS (SELECT 1 FROM public.client_auto_send_opt_ins WHERE client_id = '9c7b8b68-251a-4ae7-8e62-511e1b18b1ef') THEN
    RAISE EXCEPTION 'merge: an automatic-send setting changed card';
  END IF;
  IF (SELECT n FROM qa_queue WHERE at = 'before') <= (SELECT n FROM qa_queue WHERE at = 'start') THEN
    RAISE EXCEPTION 'merge: the task insert queued no request, so the check below proves nothing';
  END IF;
  IF (SELECT n FROM qa_queue WHERE at = 'after') <> (SELECT n FROM qa_queue WHERE at = 'before') THEN
    RAISE EXCEPTION 'merge: an outgoing request was queued';
  END IF;
END
$test$;

\ir fixtures/undo_merge_duplicate_dmm_clients.sql

DO $undo_test$
DECLARE
  v_diff text;
BEGIN
  SELECT string_agg(format('%s %s: %s -> %s', d.tbl, d.id, d.was, d.is_now), E'\n')
  INTO v_diff
  FROM (
    SELECT COALESCE(b.tbl, n.tbl) AS tbl, COALESCE(b.id, n.id) AS id, b.data AS was, n.data AS is_now
    FROM qa_before AS b
    FULL JOIN pg_temp.qa_state() AS n ON n.tbl = b.tbl AND n.id = b.id
    WHERE b.data IS DISTINCT FROM n.data
  ) AS d;
  IF v_diff IS NOT NULL THEN
    RAISE EXCEPTION 'undo: rows differ from before the merge: %', v_diff;
  END IF;
  IF (SELECT count(*) FROM net.http_request_queue) <> (SELECT n FROM qa_queue WHERE at = 'before') THEN
    RAISE EXCEPTION 'undo: an outgoing request was queued';
  END IF;
END
$undo_test$;

SELECT 'merge duplicate clients: moved, copied, archived, held rows kept, second run idle, nothing sent, undo exact' AS result;
ROLLBACK;
