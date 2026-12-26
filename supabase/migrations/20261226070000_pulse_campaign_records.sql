-- The pulse dashboard reads five weeks of report rows without timing out (aios#2520).
--
-- The page read crm_records directly. Row security then ran its role lookups for
-- every row of the chosen tables, whatever its date, because Postgres checks row
-- security before a JSON date filter. Offset paging repeated that work for every
-- page, until a page passed the 8 second statement timeout. Without an ORDER BY
-- rows could also repeat or go missing between pages.
--
-- pulse_campaign_records looks the caller's access up once, applies the same rule
-- as the SELECT policies on crm_records, and continues each page from the last
-- row's key through the index below. The policies themselves are unchanged.

-- The first 10 characters hold the day, and keep any stored value within what an
-- index entry may take. The build blocks writes to crm_records while it runs
-- (0.5 s for 420k synthetic rows on a local database).
CREATE INDEX IF NOT EXISTS idx_crm_records_table_day
  ON public.crm_records USING btree (table_id, "left"(data ->> 'date', 10), id);

-- One page of the tables' campaign-level rows dated p_from..p_to (YYYY-MM-DD) that
-- the caller may read, in (table_id, day, id) order after the p_after_* row
-- (all three of its keys, or none for the first page). At most 1000 rows a page.
CREATE OR REPLACE FUNCTION public.pulse_campaign_records(
  p_table_ids uuid[],
  p_from text,
  p_to text,
  p_after_table_id uuid DEFAULT NULL,
  p_after_day text DEFAULT NULL,
  p_after_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 1000
)
RETURNS TABLE (id uuid, table_id uuid, day text, data jsonb)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_all boolean;
  v_tenant uuid;
  v_shared_agencies uuid[];
  v_left integer := least(greatest(coalesce(p_limit, 1000), 1), 1000);
  v_table uuid;
  v_from text;
  v_found integer;
BEGIN
  IF v_user IS NULL THEN
    RETURN;
  END IF;
  IF num_nulls(p_after_table_id, p_after_day, p_after_id) NOT IN (0, 3) THEN
    RAISE EXCEPTION 'p_after_table_id, p_after_day and p_after_id go together' USING ERRCODE = '22023';
  END IF;

  v_all := coalesce(public.is_super_admin(v_user), false);
  v_tenant := public.get_user_tenant_id(v_user);
  v_shared_agencies := ARRAY(
    SELECT ata.agency_id
    FROM public.agency_tenant_access ata
    WHERE ata.accessing_tenant_id = v_tenant
  );

  -- Table by table, so each step is one ordered range of the index.
  FOR v_table IN
    SELECT DISTINCT t.id
    FROM unnest(p_table_ids) AS t(id)
    WHERE p_after_table_id IS NULL OR t.id >= p_after_table_id
    ORDER BY t.id
  LOOP
    v_from := CASE WHEN v_table = p_after_table_id THEN greatest(p_from, p_after_day) ELSE p_from END;

    RETURN QUERY
    SELECT r.id, r.table_id, "left"(r.data ->> 'date', 10), r.data
    FROM public.crm_records r
    WHERE r.table_id = v_table
      AND "left"(r.data ->> 'date', 10) >= v_from
      AND "left"(r.data ->> 'date', 10) <= p_to
      AND (
        v_table IS DISTINCT FROM p_after_table_id
        OR ("left"(r.data ->> 'date', 10), r.id) > (p_after_day, p_after_id)
      )
      AND lower(coalesce(nullif(r.data ->> 'entity_level', ''), 'campaign')) = 'campaign'
      -- The crm_records policies "Users can view records in their tenant" and
      -- "Users can view records from shared agencies"; change them together.
      AND (v_all OR r.tenant_id = v_tenant OR r.agency_id = ANY (v_shared_agencies))
    ORDER BY "left"(r.data ->> 'date', 10), r.id
    LIMIT v_left;

    GET DIAGNOSTICS v_found = ROW_COUNT;
    v_left := v_left - v_found;
    EXIT WHEN v_left <= 0;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.pulse_campaign_records(uuid[], text, text, uuid, text, uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pulse_campaign_records(uuid[], text, text, uuid, text, uuid, integer)
  TO authenticated;
