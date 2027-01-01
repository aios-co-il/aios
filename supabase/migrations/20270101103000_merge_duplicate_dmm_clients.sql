-- One-off data fix: eleven clients of one organization were opened twice. Move
-- what hangs on the duplicate card to the card that stays, then delete the
-- duplicate. Ids only, no names: the repository is public. A pair whose cards
-- are not both in that organization is skipped, so this is a no-op on Staging,
-- Preview branches and a second run.
--
-- * Backup: both cards and every linked row, except saved passwords, are
--   copied to archive.orphan_rows with reason dmm_duplicate_merge before
--   anything moves or goes by cascade.
--   The way back is supabase/tests/fixtures/undo_merge_duplicate_dmm_clients.sql,
--   which the test runs against this file.
-- * Only the tables in c_moved move: the ones these cards have rows in, and
--   tasks. A row anywhere else, or one that a guard or unique key refuses to
--   move, stays, and then the duplicate is not deleted: it is ended and marked
--   in its name. That holds articles of another organization, saved passwords,
--   and contacts or groups that may talk to Carmen about the client (access).
--   Only the rows in c_cascaded go with the card.
-- * A linked row of another organization that shares the card follows it.
-- * client_updates cannot change client (client_updates_keep_owner), so the
--   card that stays gets copies with the same author, date and text.
-- * client_team is not moved: it would give people access to a client they are
--   not on today. campaign_pulse_snapshots is rebuilt by the pulse.
-- * Nothing is sent. Of the triggers on the moved tables only
--   notify_task_notification_worker calls out, and only for a change of a
--   task's assignee, status or dates, which are not touched. A pair where
--   either card has a sending setting or a waiting run (c_sends) is left
--   whole, since a report goes to the card's own phone or email.
-- * Not covered, checked read-only to have no row for these cards:
--   crm_records.client_id and carmen_phone_calls.client_ids.
DO $merge$
DECLARE
  c_tenant constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
  c_reason constant text := 'dmm_duplicate_merge';
  c_mark constant text := ' (כפול, אוחד)';
  c_sends constant text[] := ARRAY[
    'client_auto_send_opt_ins', 'report_schedules', 'campaign_schedules',
    'automation_delayed_runs'
  ];
  c_cascaded constant text[] := ARRAY['client_updates', 'client_team', 'campaign_pulse_snapshots'];
  c_moved constant text[] := ARRAY[
    'ahrefs_reports', 'campaign_alerts', 'chat_messages', 'communication_logs',
    'crm_tables', 'gsc_keyword_snapshots', 'maskyoo_numbers',
    'marketing_pipelines', 'marketing_work_items', 'pulse_instant_alert_log',
    'reconcile_findings', 'reconcile_runs', 'seo_call_snapshots', 'seo_monthly_updates', 'tasks'
  ];
  v_pair record;
  v_link record;
  v_row record;
  v_moved integer;
  v_blocking integer;
  v_count integer;
  v_dup_agency uuid;
  v_keep_agency uuid;
  v_set text;
BEGIN
  -- The columns that point at a client: the foreign keys, and the tables that
  -- hold a client id without one, two of them as text.
  CREATE TEMP TABLE merge_link ON COMMIT DROP AS
  SELECT t.relname::text AS tbl, a.attname::text AS col, 'uuid' AS typ
  FROM pg_constraint AS f
  JOIN pg_class AS t ON t.oid = f.conrelid
  JOIN pg_attribute AS a ON a.attrelid = f.conrelid AND a.attnum = f.conkey[1]
  WHERE f.contype = 'f'
    AND f.confrelid = 'public.clients'::regclass
    AND cardinality(f.conkey) = 1
    AND t.relnamespace = 'public'::regnamespace
  UNION
  SELECT c.table_name::text, c.column_name::text, c.data_type::text
  FROM information_schema.columns AS c
  WHERE c.table_schema = 'public'
    AND c.data_type IN ('uuid', 'text')
    AND (c.table_name, c.column_name) IN (
      ('agent_memory', 'entity_id'),
      ('automation_delayed_runs', 'entity_id'),
      ('broadcast_list_members', 'entity_id'),
      ('campaign_alerts', 'client_id'),
      ('campaign_schedules', 'client_id'),
      ('carmen_whatsapp_identities', 'entity_id'),
      ('client_send_refusals', 'subject_client_id'),
      ('gsc_keyword_snapshots', 'client_id'),
      ('marketing_media_library', 'client_id'),
      ('marketing_pipelines', 'client_id'),
      ('marketing_triggers', 'client_id'),
      ('marketing_work_items', 'client_id'),
      ('seo_call_snapshots', 'client_id'),
      ('social_comments', 'client_id'),
      ('social_pages', 'client_id'),
      ('social_publications', 'client_id')
    );

  FOR v_pair IN
    SELECT p.dup, p.keep
    FROM (VALUES
      ('907477a7-2e6e-4e92-83dd-2a174e5406c9'::uuid, '16d901ec-b50f-4eaf-9220-3d59cce59185'::uuid),
      ('1916c90c-916c-40a4-b2ad-1fe910da4f87'::uuid, 'de6e6082-36b7-4330-aeb4-1157712a0881'::uuid),
      ('6536297c-b6d1-478a-8804-78da55d8d283'::uuid, 'c119106b-ab3d-4df8-bc42-9917ec0174c9'::uuid),
      ('e38bbe78-bf77-4f22-ba48-a0fef7a91640'::uuid, '9c7b8b68-251a-4ae7-8e62-511e1b18b1ef'::uuid),
      ('da7aa94f-2db2-445a-b042-00eb6c9b270b'::uuid, '5e0067c2-0043-4d7b-b2b3-d01572bdca9d'::uuid),
      ('a93f8f40-dd24-49ff-8bb6-cc9788946647'::uuid, '4af1d93a-3fd1-4235-8f9c-78bafadc42aa'::uuid),
      ('595389fb-7afc-4768-9dda-defd25607d00'::uuid, '93b61475-8a95-452f-a1a7-3fb5143381a5'::uuid),
      ('a6343182-48fa-4029-8e0d-bb108dd3b732'::uuid, 'e791f759-e834-4138-9b78-4b0c4146864a'::uuid),
      ('7f7ed121-12c5-467f-86c1-8743a9331646'::uuid, 'c73c5e50-84c7-460a-bbbb-07356b5246f5'::uuid),
      ('a8017cff-70a4-4bcf-9995-da2a93869fbc'::uuid, '496e649a-1a0d-4724-8761-84bff81c44fd'::uuid),
      ('218b92cd-5c5c-47c4-86bf-bceb00f8e7ed'::uuid, 'eaee2310-5e20-43b5-8008-77792a840e7c'::uuid)
    ) AS p (dup, keep)
  LOOP
    PERFORM 1
    FROM public.clients AS c
    WHERE c.id IN (v_pair.dup, v_pair.keep)
      AND c.tenant_id = c_tenant
      AND c.name NOT LIKE '%' || c_mark
    FOR UPDATE;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count <> 2 THEN
      RAISE NOTICE 'merge %: a card is missing, in another organization or already merged; skipped', v_pair.dup;
      CONTINUE;
    END IF;

    v_blocking := 0;
    FOR v_link IN SELECT l.tbl, l.col, l.typ FROM merge_link AS l WHERE l.tbl = ANY (c_sends) LOOP
      EXECUTE format(
        'SELECT count(*) FROM public.%1$I WHERE %2$I IN ($1::%3$s, $2::%3$s)',
        v_link.tbl, v_link.col, v_link.typ
      )
      INTO v_count
      USING v_pair.dup, v_pair.keep;
      v_blocking := v_blocking + v_count;
    END LOOP;
    IF v_blocking > 0 THEN
      RAISE NOTICE 'merge %: the cards have % sending settings; skipped', v_pair.dup, v_blocking;
      CONTINUE;
    END IF;

    SELECT d.agency_id, k.agency_id
    INTO v_dup_agency, v_keep_agency
    FROM public.clients AS d
    CROSS JOIN public.clients AS k
    WHERE d.id = v_pair.dup
      AND k.id = v_pair.keep;

    INSERT INTO archive.orphan_rows (source_table, row_id, "row", reason)
    SELECT 'clients', c.id, to_jsonb(c), c_reason
    FROM public.clients AS c
    WHERE c.id IN (v_pair.dup, v_pair.keep)
    ON CONFLICT (source_table, row_id, reason) DO NOTHING;

    -- Back up every link before the first move: a move can change a linked row.
    FOR v_link IN SELECT l.tbl, l.col, l.typ FROM merge_link AS l WHERE l.tbl <> 'client_credentials' ORDER BY 1, 2 LOOP
      EXECUTE format(
        'INSERT INTO archive.orphan_rows (source_table, row_id, "row", reason)
         SELECT $1, COALESCE((to_jsonb(x) ->> ''id'')::uuid, gen_random_uuid()), to_jsonb(x), $2
         FROM public.%I AS x
         WHERE x.%I = $3::%s
         ON CONFLICT (source_table, row_id, reason) DO NOTHING',
        v_link.tbl, v_link.col, v_link.typ
      ) USING v_link.tbl, c_reason, v_pair.dup;
    END LOOP;

    v_moved := 0;

    FOR v_link IN SELECT l.tbl, l.col, l.typ FROM merge_link AS l WHERE l.tbl <> ALL (c_cascaded) ORDER BY 1, 2 LOOP
      IF v_link.tbl <> ALL (c_moved) THEN
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = $1::%s', v_link.tbl, v_link.col, v_link.typ)
        INTO v_count
        USING v_pair.dup;
        IF v_count > 0 THEN
          v_blocking := v_blocking + v_count;
          RAISE NOTICE 'merge %: % rows of %.% are not moved', v_pair.dup, v_count, v_link.tbl, v_link.col;
        END IF;
        CONTINUE;
      END IF;

      -- A row that carries the duplicate's agency takes the other card's.
      v_set := CASE
        WHEN EXISTS (
          SELECT 1
          FROM information_schema.columns AS c
          WHERE c.table_schema = 'public'
            AND c.table_name = v_link.tbl
            AND c.column_name = 'agency_id'
        ) THEN ', agency_id = CASE WHEN agency_id = $3 THEN $4 ELSE agency_id END'
        ELSE ''
      END;

      -- Row by row, so that one refused row does not hold the others.
      FOR v_row IN EXECUTE format(
        'SELECT x.ctid AS tid, to_jsonb(x) ->> ''id'' AS id FROM public.%I AS x WHERE x.%I = $1',
        v_link.tbl, v_link.col
      ) USING v_pair.dup
      LOOP
        BEGIN
          EXECUTE format('UPDATE public.%I SET %I = $1%s WHERE ctid = $2', v_link.tbl, v_link.col, v_set)
          USING v_pair.keep, v_row.tid, v_dup_agency, v_keep_agency;
          GET DIAGNOSTICS v_count = ROW_COUNT;
          v_moved := v_moved + v_count;
          IF v_count = 0 THEN
            v_blocking := v_blocking + 1;
            RAISE NOTICE 'merge %: %.% row % was rewritten meanwhile and stays',
              v_pair.dup, v_link.tbl, v_link.col, v_row.id;
          END IF;
        EXCEPTION
          WHEN integrity_constraint_violation OR insufficient_privilege
            OR invalid_parameter_value OR raise_exception THEN
            v_blocking := v_blocking + 1;
            RAISE NOTICE 'merge %: %.% row % stays: %',
              v_pair.dup, v_link.tbl, v_link.col, v_row.id, SQLERRM;
        END;
      END LOOP;
    END LOOP;

    INSERT INTO public.client_updates (
      client_id, tenant_id, user_id, content, created_at, updated_at,
      update_type, source, source_ref, counts_as_contact, metadata
    )
    SELECT
      v_pair.keep, u.tenant_id, u.user_id, u.content, u.created_at, u.updated_at,
      u.update_type, u.source, u.source_ref, u.counts_as_contact,
      COALESCE(u.metadata, '{}'::jsonb) || jsonb_build_object('merged_from_client', v_pair.dup)
    FROM public.client_updates AS u
    WHERE u.client_id = v_pair.dup
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    SELECT count(*) - v_count
    INTO v_count
    FROM public.client_updates AS u
    WHERE u.client_id = v_pair.dup;
    IF v_count > 0 THEN
      v_blocking := v_blocking + v_count;
      RAISE NOTICE 'merge %: % updates have a twin on the other card and were not copied', v_pair.dup, v_count;
    END IF;

    -- What the delete takes by cascade must be in the archive, and a file on an
    -- update hangs on the original: otherwise the duplicate is kept.
    SELECT
      (
        SELECT count(*)
        FROM (
          SELECT 'client_updates' AS tbl, u.id FROM public.client_updates AS u WHERE u.client_id = v_pair.dup
          UNION ALL
          SELECT 'client_team', m.id FROM public.client_team AS m WHERE m.client_id = v_pair.dup
          UNION ALL
          SELECT 'campaign_pulse_snapshots', s.id
          FROM public.campaign_pulse_snapshots AS s
          WHERE s.client_id = v_pair.dup
        ) AS x
        WHERE NOT EXISTS (
          SELECT 1
          FROM archive.orphan_rows AS a
          WHERE a.source_table = x.tbl
            AND a.row_id = x.id
            AND a.reason = c_reason
        )
      ) + (
        SELECT count(*)
        FROM public.client_update_attachments AS f
        JOIN public.client_updates AS u ON u.id = f.update_id
        WHERE u.client_id = v_pair.dup
      )
    INTO v_count;
    IF v_count > 0 THEN
      v_blocking := v_blocking + v_count;
      RAISE NOTICE 'merge %: % rows would go by cascade without a backup, or are files on updates',
        v_pair.dup, v_count;
    END IF;

    -- Two reports of one kind on one account would count it twice: the moved one
    -- is switched off, not deleted.
    UPDATE public.crm_tables AS t
    SET campaign_active = false
    FROM archive.orphan_rows AS a
    WHERE a.source_table = 'crm_tables'
      AND a.reason = c_reason
      AND a.row_id = t.id
      AND (a."row" ->> 'client_id')::uuid = v_pair.dup
      AND t.client_id = v_pair.keep
      AND t.campaign_active
      AND EXISTS (
        SELECT 1
        FROM public.crm_tables AS o
        WHERE o.client_id = v_pair.keep
          AND NOT EXISTS (
            SELECT 1
            FROM archive.orphan_rows AS m
            WHERE m.source_table = 'crm_tables'
              AND m.reason = c_reason
              AND m.row_id = o.id
          )
          AND o.integration_type = t.integration_type
          AND o.campaign_active
          AND regexp_replace(
            public.extract_report_table_account_id(o.integration_type, o.integration_settings), '^act_', ''
          ) = regexp_replace(
            public.extract_report_table_account_id(t.integration_type, t.integration_settings), '^act_', ''
          )
      );

    -- A moved report writes its account on the card (crm_tables_sync_client_card).
    -- The account the card already had comes back.
    UPDATE public.clients AS k
    SET
      google_ads_account_id = COALESCE(a."row" ->> 'google_ads_account_id', k.google_ads_account_id),
      meta_ads_account_id = COALESCE(a."row" ->> 'meta_ads_account_id', k.meta_ads_account_id),
      ga_property_id = COALESCE(a."row" ->> 'ga_property_id', k.ga_property_id),
      ahrefs_domain = COALESCE(a."row" ->> 'ahrefs_domain', k.ahrefs_domain),
      gsc_site_url = COALESCE(a."row" ->> 'gsc_site_url', k.gsc_site_url)
    FROM archive.orphan_rows AS a
    WHERE k.id = v_pair.keep
      AND a.source_table = 'clients'
      AND a.reason = c_reason
      AND a.row_id = k.id;

    -- Details only the duplicate had. Nothing filled in is overwritten. A
    -- WhatsApp group is not filled: it would open the group's chat to people.
    UPDATE public.clients AS k
    SET
      contact_name = COALESCE(NULLIF(k.contact_name, ''), d.contact_name),
      phone = COALESCE(NULLIF(k.phone, ''), d.phone),
      email = COALESCE(NULLIF(k.email, ''), d.email),
      website = COALESCE(NULLIF(k.website, ''), d.website),
      retainer = COALESCE(k.retainer, d.retainer),
      tier = COALESCE(k.tier, d.tier),
      google_ads_account_id = COALESCE(NULLIF(k.google_ads_account_id, ''), d.google_ads_account_id),
      meta_ads_account_id = COALESCE(NULLIF(k.meta_ads_account_id, ''), d.meta_ads_account_id),
      ga_property_id = COALESCE(NULLIF(k.ga_property_id, ''), d.ga_property_id),
      ahrefs_domain = COALESCE(NULLIF(k.ahrefs_domain, ''), d.ahrefs_domain),
      gsc_site_url = COALESCE(NULLIF(k.gsc_site_url, ''), d.gsc_site_url)
    FROM public.clients AS d
    WHERE k.id = v_pair.keep
      AND d.id = v_pair.dup;

    -- Free text, links and files on the duplicate itself are not merged.
    PERFORM 1
    FROM public.clients AS d
    WHERE d.id = v_pair.dup
      AND (
        COALESCE(d.notes, '') <> ''
        OR COALESCE(to_jsonb(d) ->> 'folder_links', '') NOT IN ('', '[]', '{}')
        OR COALESCE(to_jsonb(d) ->> 'attachments', '') NOT IN ('', '[]', '{}')
        OR d.whatsapp_group_id IS NOT NULL
      );
    IF FOUND THEN
      v_blocking := v_blocking + 1;
      RAISE NOTICE 'merge %: the duplicate has notes, links, files or a group of its own', v_pair.dup;
    END IF;

    IF v_blocking = 0 THEN
      DELETE FROM public.clients WHERE id = v_pair.dup AND tenant_id = c_tenant;
      RAISE NOTICE 'merge %: % rows moved to %, duplicate deleted', v_pair.dup, v_moved, v_pair.keep;
    ELSE
      UPDATE public.clients
      SET
        status = 'ended',
        name = name || c_mark,
        notes = concat_ws(E'\n', NULLIF(notes, ''), 'אוחד לכרטיס ' || v_pair.keep::text)
      WHERE id = v_pair.dup
        AND tenant_id = c_tenant;
      RAISE NOTICE 'merge %: % rows moved to %, % stay, duplicate ended and marked',
        v_pair.dup, v_moved, v_pair.keep, v_blocking;
    END IF;
  END LOOP;
  DROP TABLE merge_link;
END
$merge$;
