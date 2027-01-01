-- A report belongs to its client: it moves with the client to another agency,
-- and whoever may open the client may list and open its reports (#2850).
--
-- Why: a report table or dashboard kept the agency it was created under when
-- its client moved to another agency. The reports list went by the report's
-- agency while the data check went by the client's, so SEO staff listed
-- reports that answered 403, and 55 reports of 18 active clients stayed under
-- the old agency (Production, 2027-01-01).
--
-- What changes:
-- 1. Moving a client to another agency moves its report tables and dashboards
--    with it; the ones left behind are moved once, here.
-- 2. SEO staff reach the SEO clients of every organization where they are a
--    member with the SEO role, not only the organization they have open. Same
--    rule in the clients policy, user_can_access_client and
--    get_user_client_ids, through the same two helpers.
-- 3. Whoever may open a client may read its report tables, also when the table
--    row sits in another organization.
-- 4. Stored rows shared through an agency follow the report's agency now, not
--    the agency written on each row, so an organization loses the rows
--    together with the report. Same rule in the crm_records policy and in
--    pulse_campaign_records.
--
-- Unchanged: only SEO-tagged clients for the SEO role, membership is required,
-- and the update and delete policies on clients still need the open
-- organization or a shared agency.

-- Whose SEO-tagged clients the user reaches: two lists, so a query over many
-- clients works them out once. Both answer only about the caller:
-- get_user_tenant_id is null for anyone else, and the lists are then empty.

-- The organizations whose SEO clients the user reaches: each one where they are
-- a member with the SEO role, and the open one when they have SEO scope there.
CREATE OR REPLACE FUNCTION public.user_seo_tenant_ids(_user_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN public.get_user_tenant_id(_user_id) IS NULL THEN ARRAY[]::uuid[]
  ELSE ARRAY(
    SELECT tu.tenant_id
    FROM public.tenant_users tu
    WHERE tu.user_id = _user_id
      AND (
        tu.role::text = 'seo'
        OR EXISTS (
          SELECT 1
          FROM public.user_roles ur
          WHERE ur.user_id = _user_id
            AND ur.tenant_id = tu.tenant_id
            AND ur.role = 'seo'::app_role
        )
      )
    UNION
    SELECT public.get_user_tenant_id(_user_id)
    WHERE public.user_has_seo_scope(_user_id)
  ) END;
$function$;

REVOKE ALL ON FUNCTION public.user_seo_tenant_ids(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_seo_tenant_ids(uuid) TO authenticated, service_role;

-- The agencies shared with the open organization, when the user has SEO scope
-- there.
CREATE OR REPLACE FUNCTION public.user_seo_shared_agency_ids(_user_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT ARRAY(
    SELECT ata.agency_id
    FROM public.agency_tenant_access ata
    WHERE ata.accessing_tenant_id = (SELECT public.get_user_tenant_id(_user_id))
      AND (SELECT public.user_has_seo_scope(_user_id))
  );
$function$;

REVOKE ALL ON FUNCTION public.user_seo_shared_agency_ids(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_seo_shared_agency_ids(uuid) TO authenticated, service_role;

-- SEO staff read the SEO-tagged clients they reach.
DROP POLICY IF EXISTS "SEO users view SEO-tagged clients" ON public.clients;
CREATE POLICY "SEO users view SEO-tagged clients" ON public.clients
FOR SELECT TO authenticated
USING (
  (is_seo_client = true OR services @> '["seo"]'::jsonb)
  AND (
    tenant_id = ANY ((SELECT public.user_seo_tenant_ids(auth.uid()))::uuid[])
    OR agency_id = ANY ((SELECT public.user_seo_shared_agency_ids(auth.uid()))::uuid[])
  )
);

-- Whether the user may open the client. Only the SEO branch differs from the
-- earlier version: it goes by the two lists above.
CREATE OR REPLACE FUNCTION public.user_can_access_client(_user_id uuid, _client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH client_scope AS (
    SELECT id, tenant_id, agency_id, is_seo_client, services
    FROM public.clients
    WHERE id = _client_id
    LIMIT 1
  )
  SELECT EXISTS (
    SELECT 1
    FROM client_scope c
    WHERE
      public.is_super_admin(_user_id)
      OR (
        (public.has_role(_user_id, 'owner'::app_role) OR public.has_role(_user_id, 'agency_owner'::app_role))
        AND (
          c.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
        )
      )
      OR (
        EXISTS (
          SELECT 1
          FROM public.tenant_users tu
          WHERE tu.user_id = _user_id
            AND tu.role IN ('owner', 'agency_owner')
            AND (
              c.tenant_id = tu.tenant_id
              OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
            )
        )
      )
      OR (
        public.has_role(_user_id, 'team_manager'::app_role)
        AND public.user_manages_agency(_user_id, c.agency_id)
        AND (
          c.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
        )
      )
      OR (
        EXISTS (
          SELECT 1
          FROM public.tenant_users tu
          WHERE tu.user_id = _user_id
            AND tu.role = 'team_manager'
            AND (
              c.tenant_id = tu.tenant_id
              OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
            )
        )
        AND public.user_manages_agency(_user_id, c.agency_id)
      )
      OR (
        public.has_role(_user_id, 'sales_person'::app_role)
        AND c.agency_id = ANY(COALESCE(public.get_user_sales_person_agency_ids(_user_id), ARRAY[]::uuid[]))
      )
      OR (
        public.has_role(_user_id, 'campaigner'::app_role)
        AND c.id = ANY(COALESCE(public.get_user_client_ids(_user_id), ARRAY[]::uuid[]))
      )
      OR (
        (
          c.is_seo_client = true
          OR c.services @> '["seo"]'::jsonb
        )
        AND (
          c.tenant_id = ANY ((SELECT public.user_seo_tenant_ids(_user_id))::uuid[])
          OR c.agency_id = ANY ((SELECT public.user_seo_shared_agency_ids(_user_id))::uuid[])
        )
      )
  );
$function$;

-- The clients on the user's team plus the SEO clients they reach. Only the SEO
-- part differs from the earlier version.
CREATE OR REPLACE FUNCTION public.get_user_client_ids(_user_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH campaigner_clients AS (
    SELECT ct.client_id
    FROM public.profiles p
    JOIN public.campaigners c ON c.id = p.campaigner_id
    JOIN public.client_team ct ON ct.campaigner_id = p.campaigner_id
    WHERE p.id = _user_id
      AND public.has_role(_user_id, 'campaigner'::app_role)
      AND EXISTS (
        SELECT 1 FROM public.tenant_users tu
        WHERE tu.user_id = _user_id
          AND tu.tenant_id = c.tenant_id
      )
  ),
  seo_clients AS (
    SELECT c.id AS client_id
    FROM public.clients c
    WHERE (
        c.is_seo_client = true
        OR c.services @> '["seo"]'::jsonb
      )
      AND (
        c.tenant_id = ANY ((SELECT public.user_seo_tenant_ids(_user_id))::uuid[])
        OR c.agency_id = ANY ((SELECT public.user_seo_shared_agency_ids(_user_id))::uuid[])
      )
  )
  SELECT COALESCE(
    ARRAY_AGG(DISTINCT client_id),
    ARRAY[]::uuid[]
  )
  FROM (
    SELECT client_id FROM campaigner_clients
    UNION ALL
    SELECT client_id FROM seo_clients
  ) combined
$function$;

-- Whoever may open the client reads its report tables, whichever organization
-- the table row sits in. Postgres checks the policies of a table in reverse name
-- order, so this name puts the costliest check last, after the ones by tenant
-- and agency.
DROP POLICY IF EXISTS "Access to the client opens its report tables" ON public.crm_tables;
CREATE POLICY "Access to the client opens its report tables" ON public.crm_tables
FOR SELECT TO authenticated
USING (client_id IS NOT NULL AND public.user_can_access_client(auth.uid(), client_id));

-- Whether the report's current agency is shared with the caller's open
-- organization.
CREATE OR REPLACE FUNCTION public.report_agency_shared_with_caller(_table_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.crm_tables t
    WHERE t.id = _table_id
      AND public.user_has_cross_tenant_agency_access(auth.uid(), t.agency_id)
  );
$function$;

REVOKE ALL ON FUNCTION public.report_agency_shared_with_caller(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_agency_shared_with_caller(uuid) TO authenticated, service_role;

-- Rows filed under an agency are read through the report's agency, so they
-- leave with the report. Rows without an agency stay closed here, as before.
DROP POLICY IF EXISTS "Users can view records from shared agencies" ON public.crm_records;
CREATE POLICY "Users can view records from shared agencies" ON public.crm_records
FOR SELECT TO authenticated
USING (
  agency_id IS NOT NULL
  AND (public.report_agency_shared_with_caller(table_id) OR public.is_super_admin(auth.uid()))
);

-- The pulse dashboard's reader repeats the two crm_records policies, so it
-- follows the report's agency too. Nothing else in it differs from the earlier
-- version.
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
  v_shared boolean;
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

  -- Table by table, so each step is one ordered range of the index.
  FOR v_table IN
    SELECT DISTINCT t.id
    FROM unnest(p_table_ids) AS t(id)
    WHERE p_after_table_id IS NULL OR t.id >= p_after_table_id
    ORDER BY t.id
  LOOP
    v_from := CASE WHEN v_table = p_after_table_id THEN greatest(p_from, p_after_day) ELSE p_from END;
    v_shared := public.report_agency_shared_with_caller(v_table);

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
      AND (v_all OR r.tenant_id = v_tenant OR (v_shared AND r.agency_id IS NOT NULL))
    ORDER BY "left"(r.data ->> 'date', 10), r.id
    LIMIT v_left;

    GET DIAGNOSTICS v_found = ROW_COUNT;
    v_left := v_left - v_found;
    EXIT WHEN v_left <= 0;
  END LOOP;
END;
$$;

-- Moves a client's report tables and dashboards to the client's new agency.
CREATE OR REPLACE FUNCTION public.move_reports_with_client()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.crm_tables
  SET agency_id = NEW.agency_id
  WHERE client_id = NEW.id
    AND agency_id IS DISTINCT FROM NEW.agency_id;

  UPDATE public.crm_dashboards
  SET agency_id = NEW.agency_id
  WHERE client_id = NEW.id
    AND agency_id IS DISTINCT FROM NEW.agency_id;

  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.move_reports_with_client() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS clients_move_reports ON public.clients;
CREATE TRIGGER clients_move_reports
AFTER UPDATE OF agency_id ON public.clients
FOR EACH ROW
WHEN (NEW.agency_id IS NOT NULL AND NEW.agency_id IS DISTINCT FROM OLD.agency_id)
EXECUTE FUNCTION public.move_reports_with_client();

-- Reports left under an earlier agency join their client, once.
UPDATE public.crm_tables t
SET agency_id = c.agency_id
FROM public.clients c
WHERE c.id = t.client_id
  AND c.agency_id IS NOT NULL
  AND t.agency_id IS DISTINCT FROM c.agency_id;

UPDATE public.crm_dashboards d
SET agency_id = c.agency_id
FROM public.clients c
WHERE c.id = d.client_id
  AND c.agency_id IS NOT NULL
  AND d.agency_id IS DISTINCT FROM c.agency_id;
