-- One-off data fix: eight clients of one organization were opened twice. Move
-- what hangs on the duplicate card to the card that stays, then delete the
-- duplicate. Ids only, no names: the repository is public. A pair whose cards
-- are not both in that organization is skipped, so this is a no-op on Staging,
-- Preview branches and a second run.
--
-- * Backup: every row is copied to archive.orphan_rows, as it was, with reason
--   dmm_duplicate_merge (saved passwords are moved but not copied there).
-- * No guard is switched off. A row that a unique key or a tenant check keeps
--   on the duplicate stays there, and that duplicate is not deleted: it is
--   ended and marked in its name.
-- * client_updates cannot change client (client_updates_keep_owner), so the
--   card that stays gets copies with the same author, date and text.
-- * client_team stays behind: moving it would give people access to a client
--   they are not on today. campaign_pulse_snapshots is rebuilt by the pulse.
DO $merge$
DECLARE
  c_tenant constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
  c_reason constant text := 'dmm_duplicate_merge';
  c_mark constant text := ' (כפול, אוחד)';
  c_not_moved constant text[] := ARRAY['client_updates', 'client_team', 'campaign_pulse_snapshots'];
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
      ('a6343182-48fa-4029-8e0d-bb108dd3b732'::uuid, 'e791f759-e834-4138-9b78-4b0c4146864a'::uuid)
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
        IF v_link.tbl <> 'client_credentials' THEN
          INSERT INTO archive.orphan_rows (source_table, row_id, "row", reason)
          VALUES (
            v_link.tbl,
            COALESCE((v_row.data ->> 'id')::uuid, gen_random_uuid()),
            v_row.data,
            c_reason
          )
          ON CONFLICT (source_table, row_id, reason) DO NOTHING;
        END IF;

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

    -- Two reports on one Meta account would count its spend twice: the moved
    -- one is switched off, not deleted.
    UPDATE public.crm_tables AS t
    SET campaign_active = false
    FROM archive.orphan_rows AS a
    WHERE a.source_table = 'crm_tables'
      AND a.reason = c_reason
      AND a.row_id = t.id
      AND (a."row" ->> 'client_id')::uuid = v_pair.dup
      AND t.client_id = v_pair.keep
      AND t.integration_type = 'facebook_insights'
      AND t.campaign_active
      AND EXISTS (
        SELECT 1
        FROM public.crm_tables AS o
        WHERE o.client_id = v_pair.keep
          AND o.id <> t.id
          AND o.integration_type = t.integration_type
          AND o.campaign_active
          AND o.integration_settings ->> 'ad_account_id' = t.integration_settings ->> 'ad_account_id'
      );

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
