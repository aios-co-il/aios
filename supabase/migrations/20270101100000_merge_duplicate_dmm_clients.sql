-- One-off data fix: twelve clients of one organization were opened twice. Move
-- what hangs on the duplicate card to the card that stays, then delete the
-- duplicate. Ids only, no names: the repository is public. A pair whose cards
-- are not both in that organization is skipped, so this is a no-op on Staging,
-- Preview branches and a second run.
--
-- * Backup: every row is copied to archive.orphan_rows, as it was, with reason
--   dmm_duplicate_merge, before anything moves or goes by cascade. The way
--   back is supabase/tests/fixtures/undo_merge_duplicate_dmm_clients.sql, which
--   the test runs against this file.
-- * No guard is switched off. A row that a unique key or a tenant check keeps
--   on the duplicate stays there, and that duplicate is not deleted: it is
--   ended and marked in its name.
-- * client_updates cannot change client (client_updates_keep_owner), so the
--   card that stays gets copies with the same author, date and text.
-- * client_team stays behind: moving it would give people access to a client
--   they are not on today. campaign_pulse_snapshots is rebuilt by the pulse.
-- * Nothing is sent. Of the triggers on these tables only
--   notify_task_notification_worker calls out, and it fires on a task's
--   assignee, status or dates, which are not touched. Settings that make the
--   system send (c_held: automatic sends, report and campaign schedules) and
--   saved passwords never change card: a duplicate that has one is kept.
DO $merge$
DECLARE
  c_tenant constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
  c_reason constant text := 'dmm_duplicate_merge';
  c_mark constant text := ' (כפול, אוחד)';
  c_not_moved constant text[] := ARRAY['client_updates', 'client_team', 'campaign_pulse_snapshots'];
  c_held constant text[] := ARRAY[
    'client_auto_send_opt_ins', 'report_schedules', 'campaign_schedules', 'client_credentials'
  ];
  v_pair record;
  v_link record;
  v_row record;
  v_moved integer;
  v_left integer;
  v_count integer;
  v_dup_agency uuid;
  v_keep_agency uuid;
  v_set text;
BEGIN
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
      ('c925a6b2-ea64-4316-bf2b-c3b9c4268dde'::uuid, '1b87dfaf-8fe1-4874-9b57-dcffe2f1a86c'::uuid),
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

    v_moved := 0;
    v_left := 0;

    -- Every column that points at a client: the foreign keys, and the tables
    -- that hold a client id without one.
    FOR v_link IN
      SELECT t.relname AS tbl, a.attname AS col
      FROM pg_constraint AS k
      JOIN pg_class AS t ON t.oid = k.conrelid
      JOIN pg_attribute AS a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
      WHERE k.contype = 'f'
        AND k.confrelid = 'public.clients'::regclass
        AND cardinality(k.conkey) = 1
        AND t.relnamespace = 'public'::regnamespace
      UNION
      SELECT c.table_name, c.column_name
      FROM information_schema.columns AS c
      WHERE c.table_schema = 'public'
        AND c.data_type = 'uuid'
        AND (c.table_name, c.column_name) IN (
          ('campaign_alerts', 'client_id'),
          ('campaign_schedules', 'client_id'),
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
        )
      ORDER BY 1, 2
    LOOP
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

      FOR v_row IN EXECUTE format(
        'SELECT x.ctid AS tid, to_jsonb(x) AS data FROM public.%I AS x WHERE x.%I = $1',
        v_link.tbl, v_link.col
      ) USING v_pair.dup
      LOOP
        IF v_link.tbl = ANY (c_held) THEN
          v_left := v_left + 1;
          CONTINUE;
        END IF;

        INSERT INTO archive.orphan_rows (source_table, row_id, "row", reason)
        VALUES (
          v_link.tbl,
          COALESCE((v_row.data ->> 'id')::uuid, gen_random_uuid()),
          v_row.data,
          c_reason
        )
        ON CONFLICT (source_table, row_id, reason) DO NOTHING;

        CONTINUE WHEN v_link.tbl = ANY (c_not_moved);

        BEGIN
          EXECUTE format('UPDATE public.%I SET %I = $1%s WHERE ctid = $2', v_link.tbl, v_link.col, v_set)
          USING v_pair.keep, v_row.tid, v_dup_agency, v_keep_agency;
          GET DIAGNOSTICS v_count = ROW_COUNT;
          v_moved := v_moved + v_count;
          -- A row a trigger rewrote meanwhile is not lost: it keeps the card.
          v_left := v_left + 1 - v_count;
        EXCEPTION
          WHEN unique_violation OR insufficient_privilege THEN
            v_left := v_left + 1;
            RAISE NOTICE 'merge %: %.% row % stays: %',
              v_pair.dup, v_link.tbl, v_link.col, v_row.data ->> 'id', SQLERRM;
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

    -- What the delete takes by cascade must be in the archive, and a file on an
    -- update hangs on the original: otherwise the duplicate is kept.
    SELECT count(*)
    INTO v_count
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
    );
    v_left := v_left + v_count;
    SELECT count(*)
    INTO v_count
    FROM public.client_update_attachments AS f
    JOIN public.client_updates AS u ON u.id = f.update_id
    WHERE u.client_id = v_pair.dup;
    v_left := v_left + v_count;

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
          AND o.id <> t.id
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

    -- Details only the duplicate had. Nothing filled in is overwritten.
    UPDATE public.clients AS k
    SET
      contact_name = COALESCE(NULLIF(k.contact_name, ''), d.contact_name),
      phone = COALESCE(NULLIF(k.phone, ''), d.phone),
      email = COALESCE(NULLIF(k.email, ''), d.email),
      website = COALESCE(NULLIF(k.website, ''), d.website),
      retainer = COALESCE(k.retainer, d.retainer),
      tier = COALESCE(k.tier, d.tier),
      whatsapp_group_id = COALESCE(k.whatsapp_group_id, d.whatsapp_group_id)
    FROM public.clients AS d
    WHERE k.id = v_pair.keep
      AND d.id = v_pair.dup;

    IF v_left = 0 THEN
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
        v_pair.dup, v_moved, v_pair.keep, v_left;
    END IF;
  END LOOP;
END
$merge$;
