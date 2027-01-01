-- The way back from 20270101100000_merge_duplicate_dmm_clients. To use it,
-- copy it into a new migration. It reads the archive (reason
-- dmm_duplicate_merge) and brings back deleted cards, rows that went by
-- cascade, and each moved row's card, agency and active switch. Details of the
-- card that stayed return to the archived value where the merge filled them, and
-- its ad and analytics account ids always. The archive itself is kept.
-- None of the duplicates was in onboarding; bringing such a card back would
-- also open an onboarding for it.
DO $undo$
DECLARE
  c_reason constant text := 'dmm_duplicate_merge';
  c_cascaded constant text[] := ARRAY['client_updates', 'client_team', 'campaign_pulse_snapshots'];
  v_old record;
  v_col text;
  v_set text;
  v_diff text;
  v_exists boolean;
BEGIN
  -- The duplicates: the archived cards that the archived rows hang on, and
  -- those that are gone or marked.
  CREATE TEMP TABLE undo_dup ON COMMIT DROP AS
  SELECT a.row_id AS id, a."row" AS data
  FROM archive.orphan_rows AS a
  LEFT JOIN public.clients AS c ON c.id = a.row_id
  WHERE a.source_table = 'clients'
    AND a.reason = c_reason
    AND (c.id IS NULL OR c.name LIKE '% (כפול, אוחד)');

  INSERT INTO public.clients
  SELECT (jsonb_populate_record(NULL::public.clients, d.data || '{"responsible_campaigner_id": null}')).*
  FROM undo_dup AS d
  WHERE NOT EXISTS (SELECT 1 FROM public.clients AS c WHERE c.id = d.id);

  UPDATE public.clients AS c
  SET status = o.status, name = o.name, notes = o.notes
  FROM undo_dup AS d
  CROSS JOIN LATERAL jsonb_populate_record(NULL::public.clients, d.data) AS o
  WHERE c.id = d.id;

  DELETE FROM public.client_updates AS u
  USING undo_dup AS d
  WHERE u.metadata ->> 'merged_from_client' = d.id::text
    AND u.client_id <> d.id;

  FOR v_old IN
    SELECT a.source_table AS tbl, a.row_id AS id, a."row" AS data
    FROM archive.orphan_rows AS a
    WHERE a.reason = c_reason
      AND a.source_table <> 'clients'
    ORDER BY a.source_table, a.row_id
  LOOP
    -- These never moved.
    CONTINUE WHEN v_old.tbl IN ('agent_memory', 'automation_delayed_runs');

    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1)', v_old.tbl)
    INTO v_exists
    USING v_old.id;

    IF NOT v_exists THEN
      -- Only what the cascade took: a row someone deleted later stays deleted.
      IF v_old.tbl <> ALL (c_cascaded) THEN
        RAISE NOTICE 'undo: % % was deleted after the merge; not restored', v_old.tbl, v_old.id;
        CONTINUE;
      END IF;
      EXECUTE format(
        'INSERT INTO public.%1$I SELECT (jsonb_populate_record(NULL::public.%1$I, $1)).*',
        v_old.tbl
      ) USING v_old.data;
      CONTINUE;
    END IF;
    CONTINUE WHEN v_old.tbl = ANY (c_cascaded);

    v_set := NULL;
    v_diff := NULL;
    FOR v_col IN
      SELECT c.column_name
      FROM information_schema.columns AS c
      WHERE c.table_schema = 'public'
        AND c.table_name = v_old.tbl
        AND (
          v_old.data ->> c.column_name IN (SELECT d.id::text FROM undo_dup AS d)
          OR c.column_name = 'agency_id'
          OR (v_old.tbl = 'crm_tables' AND c.column_name IN ('campaign_active', 'switched_off_with_client'))
        )
    LOOP
      v_set := concat_ws(', ', v_set, format('%1$I = o.%1$I', v_col));
      v_diff := concat_ws(' OR ', v_diff, format('t.%1$I IS DISTINCT FROM o.%1$I', v_col));
    END LOOP;
    CONTINUE WHEN v_set IS NULL;
    EXECUTE format(
      'UPDATE public.%1$I AS t SET %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1) AS o
       WHERE t.id = $2 AND (%3$s)',
      v_old.tbl, v_set, v_diff
    ) USING v_old.data, v_old.id;
  END LOOP;

  -- The insert trigger may have stamped an old update as contact.
  UPDATE public.client_updates AS u
  SET counts_as_contact = o.counts_as_contact, metadata = o.metadata
  FROM archive.orphan_rows AS a
  CROSS JOIN LATERAL jsonb_populate_record(NULL::public.client_updates, a."row") AS o
  WHERE a.source_table = 'client_updates'
    AND a.reason = c_reason
    AND u.id = a.row_id;

  UPDATE public.clients AS c
  SET responsible_campaigner_id = (d.data ->> 'responsible_campaigner_id')::uuid
  FROM undo_dup AS d
  WHERE c.id = d.id
    AND d.data ->> 'responsible_campaigner_id' IS NOT NULL;

  -- Details the merge filled on the card that stayed.
  UPDATE public.clients AS c
  SET
    contact_name = CASE WHEN COALESCE(o.contact_name, '') = '' THEN o.contact_name ELSE c.contact_name END,
    phone = CASE WHEN COALESCE(o.phone, '') = '' THEN o.phone ELSE c.phone END,
    email = CASE WHEN COALESCE(o.email, '') = '' THEN o.email ELSE c.email END,
    website = CASE WHEN COALESCE(o.website, '') = '' THEN o.website ELSE c.website END,
    retainer = CASE WHEN o.retainer IS NULL THEN NULL ELSE c.retainer END,
    tier = CASE WHEN o.tier IS NULL THEN NULL ELSE c.tier END,
    meta_ads_account_id = o.meta_ads_account_id,
    google_ads_account_id = o.google_ads_account_id,
    ga_property_id = o.ga_property_id,
    ahrefs_domain = o.ahrefs_domain,
    gsc_site_url = o.gsc_site_url
  FROM archive.orphan_rows AS a
  CROSS JOIN LATERAL jsonb_populate_record(NULL::public.clients, a."row") AS o
  WHERE a.source_table = 'clients'
    AND a.reason = c_reason
    AND c.id = a.row_id;
  DROP TABLE undo_dup;
END
$undo$;
