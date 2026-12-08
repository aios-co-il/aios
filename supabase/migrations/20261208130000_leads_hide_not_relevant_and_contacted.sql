-- Leads marked "not relevant" are hidden by default on the leads screen, a
-- lead in "new" that gets a response status moves to "contacted", and the
-- leads left on deleted pipeline stages move to "contacted" (#1692).

-- 1. get_leads_by_stages takes p_hide_response_statuses: the kanban drops
-- those response statuses on the server, so stage counts match the cards.
-- Leads with no response status are kept. The signature changes, so the old
-- one is dropped first; the tenant guard and grants stay as before.

DROP FUNCTION IF EXISTS public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date);

-- Kanban leads per pipeline stage, with counts, for the leads screen filters;
-- p_hide_response_statuses drops leads with those response statuses.
CREATE FUNCTION "public"."get_leads_by_stages"("p_tenant_id" "uuid", "p_agency_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_stages" "text"[] DEFAULT NULL::"text"[], "p_limit_per_stage" integer DEFAULT 50, "p_search_query" "text" DEFAULT NULL::"text", "p_from_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_to_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_sales_person_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_response_statuses" "text"[] DEFAULT NULL::"text"[], "p_follow_up_today" boolean DEFAULT false, "p_start_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_end_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_tag_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_offset_per_stage" integer DEFAULT 0, "p_follow_up_overdue" boolean DEFAULT false, "p_follow_up_from" date DEFAULT NULL::date, "p_follow_up_to" date DEFAULT NULL::date, "p_hide_response_statuses" "text"[] DEFAULT NULL::"text"[]) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  result JSONB := '{}'::JSONB;
  stage_record RECORD;
  stage_leads JSONB;
  stage_count BIGINT;
  search_pattern TEXT;
  phone_digits TEXT;
  effective_start_date timestamp with time zone;
  effective_end_date timestamp with time zone;
  -- Follow-up dates are Israeli calendar days; CURRENT_DATE is the UTC day.
  today_il date := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
  follow_up_filtered boolean := p_follow_up_today OR p_follow_up_overdue;
BEGIN
  PERFORM public.require_tenant_reader(p_tenant_id);

  IF p_search_query IS NOT NULL AND p_search_query != '' THEN
    search_pattern := '%' || lower(p_search_query) || '%';
    IF length(regexp_replace(p_search_query, '\D', '', 'g')) >= 8 THEN
      phone_digits := right(regexp_replace(p_search_query, '\D', '', 'g'), 9);
    END IF;
  END IF;

  effective_start_date := COALESCE(p_start_date, p_from_date);
  effective_end_date := COALESCE(p_end_date, p_to_date);

  FOR stage_record IN
    SELECT id, stage_key, label, color, sort_order
    FROM lead_pipeline_stages
    WHERE tenant_id = p_tenant_id AND is_active = true
    ORDER BY sort_order ASC
  LOOP
    IF p_stages IS NULL OR stage_record.stage_key = ANY(p_stages) THEN

      SELECT COUNT(*)
      INTO stage_count
      FROM leads l
      WHERE l.tenant_id = p_tenant_id
        AND l.archived_at IS NULL
        AND l.status = stage_record.stage_key
        AND (
          p_agency_ids IS NULL
          OR l.agency_id IS NULL
          OR l.agency_id = ANY(p_agency_ids)
          OR l.sales_person_id = public.get_user_sales_person_id(auth.uid())
          OR EXISTS (
            SELECT 1
            FROM lead_sales_people lsp
            WHERE lsp.lead_id = l.id
              AND lsp.sales_person_id = public.get_user_sales_person_id(auth.uid())
          )
          OR (
            p_sales_person_ids IS NOT NULL
            AND (
              l.sales_person_id = ANY(p_sales_person_ids)
              OR EXISTS (
                SELECT 1
                FROM lead_sales_people lsp
                WHERE lsp.lead_id = l.id
                  AND lsp.sales_person_id = ANY(p_sales_person_ids)
              )
            )
          )
        )
        AND (
          p_sales_person_ids IS NULL
          OR l.sales_person_id = ANY(p_sales_person_ids)
          OR EXISTS (
            SELECT 1
            FROM lead_sales_people lsp
            WHERE lsp.lead_id = l.id
              AND lsp.tenant_id = l.tenant_id
              AND lsp.sales_person_id = ANY(p_sales_person_ids)
          )
        )
        AND (p_response_statuses IS NULL OR l.response_status = ANY(p_response_statuses))
        AND (p_hide_response_statuses IS NULL OR l.response_status IS NULL
          OR NOT (l.response_status = ANY(p_hide_response_statuses)))
        AND (effective_start_date IS NULL OR l.created_at >= effective_start_date)
        AND (effective_end_date IS NULL OR l.created_at <= effective_end_date)
        AND (p_follow_up_from IS NULL OR l.follow_up_date >= p_follow_up_from)
        AND (p_follow_up_to IS NULL OR l.follow_up_date <= p_follow_up_to)
        AND (NOT follow_up_filtered
          OR (p_follow_up_today AND l.follow_up_date = today_il)
          OR (p_follow_up_overdue AND l.follow_up_date < today_il))
        AND (search_pattern IS NULL OR (
          lower(COALESCE(l.contact_name, '')) LIKE search_pattern OR
          lower(COALESCE(l.company_name, '')) LIKE search_pattern OR
          lower(COALESCE(l.email, '')) LIKE search_pattern OR
          COALESCE(l.phone, '') LIKE search_pattern OR
          lower(COALESCE(l.campaign_name, '')) LIKE search_pattern OR
          (
            phone_digits IS NOT NULL
            AND regexp_replace(COALESCE(l.phone, ''), '\D', '', 'g') LIKE '%' || phone_digits || '%'
          )
        ))
        AND (p_tag_ids IS NULL OR EXISTS (
          SELECT 1
          FROM chat_contact_tags cct
          WHERE cct.lead_id = l.id
            AND cct.tag_id = ANY(p_tag_ids)
        ));

      SELECT COALESCE(jsonb_agg(lead_data ORDER BY
        CASE WHEN follow_up_filtered THEN (lead_data->>'follow_up_date') END ASC NULLS LAST,
        (lead_data->>'created_at') DESC
      ), '[]'::JSONB)
      INTO stage_leads
      FROM (
        SELECT jsonb_build_object(
          'id', l.id,
          'contact_name', l.contact_name,
          'company_name', l.company_name,
          'email', l.email,
          'phone', l.phone,
          'source', l.source,
          'first_source', l.first_source,
          'campaign_name', l.campaign_name,
          'status', l.status,
          'response_status', l.response_status,
          'notes', l.notes,
          'agency_id', l.agency_id,
          'sales_person_id', l.sales_person_id,
          'created_at', l.created_at,
          'first_created_at', l.first_created_at,
          'updated_at', l.updated_at,
          'follow_up_date', l.follow_up_date,
          'estimated_deal_value', l.estimated_deal_value,
          'won_date', l.won_date,
          'folder_link', l.folder_link,
          'industry', l.industry,
          'tenant_id', l.tenant_id,
          'manychat_subscriber_id', l.manychat_subscriber_id,
          'active_chat_provider', l.active_chat_provider,
          'whatsapp_avatar_url', l.whatsapp_avatar_url,
          'leadgen_id', NULL,
          'lead_sales_people', COALESCE(
            (SELECT jsonb_agg(jsonb_build_object('sales_person_id', lsp.sales_person_id))
             FROM lead_sales_people lsp
             WHERE lsp.lead_id = l.id AND lsp.tenant_id = l.tenant_id),
            '[]'::jsonb
          )
        ) as lead_data
        FROM leads l
        WHERE l.tenant_id = p_tenant_id
          AND l.archived_at IS NULL
          AND l.status = stage_record.stage_key
          AND (
            p_agency_ids IS NULL
            OR l.agency_id IS NULL
            OR l.agency_id = ANY(p_agency_ids)
            OR l.sales_person_id = public.get_user_sales_person_id(auth.uid())
            OR EXISTS (
              SELECT 1
              FROM lead_sales_people lsp
              WHERE lsp.lead_id = l.id
                AND lsp.sales_person_id = public.get_user_sales_person_id(auth.uid())
            )
            OR (
              p_sales_person_ids IS NOT NULL
              AND (
                l.sales_person_id = ANY(p_sales_person_ids)
                OR EXISTS (
                  SELECT 1
                  FROM lead_sales_people lsp
                  WHERE lsp.lead_id = l.id
                    AND lsp.sales_person_id = ANY(p_sales_person_ids)
                )
              )
            )
          )
          AND (
            p_sales_person_ids IS NULL
            OR l.sales_person_id = ANY(p_sales_person_ids)
            OR EXISTS (
              SELECT 1
              FROM lead_sales_people lsp
              WHERE lsp.lead_id = l.id
                AND lsp.tenant_id = l.tenant_id
                AND lsp.sales_person_id = ANY(p_sales_person_ids)
            )
          )
          AND (p_response_statuses IS NULL OR l.response_status = ANY(p_response_statuses))
          AND (p_hide_response_statuses IS NULL OR l.response_status IS NULL
            OR NOT (l.response_status = ANY(p_hide_response_statuses)))
          AND (effective_start_date IS NULL OR l.created_at >= effective_start_date)
          AND (effective_end_date IS NULL OR l.created_at <= effective_end_date)
        AND (p_follow_up_from IS NULL OR l.follow_up_date >= p_follow_up_from)
        AND (p_follow_up_to IS NULL OR l.follow_up_date <= p_follow_up_to)
          AND (NOT follow_up_filtered
          OR (p_follow_up_today AND l.follow_up_date = today_il)
          OR (p_follow_up_overdue AND l.follow_up_date < today_il))
          AND (search_pattern IS NULL OR (
            lower(COALESCE(l.contact_name, '')) LIKE search_pattern OR
            lower(COALESCE(l.company_name, '')) LIKE search_pattern OR
            lower(COALESCE(l.email, '')) LIKE search_pattern OR
            COALESCE(l.phone, '') LIKE search_pattern OR
            lower(COALESCE(l.campaign_name, '')) LIKE search_pattern OR
            (
              phone_digits IS NOT NULL
              AND regexp_replace(COALESCE(l.phone, ''), '\D', '', 'g') LIKE '%' || phone_digits || '%'
            )
          ))
          AND (p_tag_ids IS NULL OR EXISTS (
            SELECT 1
            FROM chat_contact_tags cct
            WHERE cct.lead_id = l.id
              AND cct.tag_id = ANY(p_tag_ids)
          ))
        ORDER BY
          CASE WHEN follow_up_filtered THEN l.follow_up_date END ASC NULLS LAST,
          l.created_at DESC
        LIMIT p_limit_per_stage
        OFFSET p_offset_per_stage
      ) sub;

      result := result || jsonb_build_object(
        stage_record.stage_key,
        jsonb_build_object(
          'id', stage_record.id,
          'label', stage_record.label,
          'color', stage_record.color,
          'sort_order', stage_record.sort_order,
          'leads', stage_leads,
          'total_count', stage_count
        )
      );
    END IF;
  END LOOP;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[]) TO authenticated, service_role;

-- 2. A lead still in the "new" stage that gets a response status (no answer,
-- not relevant, in progress...) moves to the "contacted" stage, wherever the
-- status is set from (leads screen, chat, Carmen, automations). Only for a
-- tenant that has an active "contacted" stage, and not when the same update
-- already changes the stage.

-- Moves a "new" lead to "contacted" when its response status is set.
CREATE OR REPLACE FUNCTION public.leads_move_new_to_contacted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND OLD.status = 'new'
    AND NEW.status = 'new'
    AND NEW.response_status IS DISTINCT FROM OLD.response_status
    AND NULLIF(NEW.response_status, '') IS NOT NULL
    -- 'no_status' is the "ללא סטטוס" choice, which clears the status.
    AND NEW.response_status <> 'no_status'
  THEN
    IF EXISTS (
      SELECT 1
      FROM lead_pipeline_stages s
      WHERE s.tenant_id = NEW.tenant_id
        AND s.stage_key = 'contacted'
        AND s.is_active
    ) THEN
      NEW.status := 'contacted';
    ELSE
      RAISE NOTICE 'lead % stays in new: tenant % has no active contacted stage', NEW.id, NEW.tenant_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.leads_move_new_to_contacted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS leads_move_new_to_contacted ON public.leads;
CREATE TRIGGER leads_move_new_to_contacted
  BEFORE UPDATE OF response_status ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.leads_move_new_to_contacted();

-- 3. Leads on pipeline stages that were deleted show on no kanban column.
-- Production read on 2026-12-08: P.D. Psagot 428 on custom_1791875108109,
-- Promo 2 on follow_up, Yuval-Uzana 3 on custom_1770626517761 and 1 on
-- follow_up (434). Each moves to its tenant's "contacted" stage, only while
-- that key is still not a stage of the tenant. The old stage of every moved
-- lead is kept in lead_orphan_stage_moves, so the move can be undone.

-- Leads moved off a deleted pipeline stage, and the stage they were on.
CREATE TABLE IF NOT EXISTS public.lead_orphan_stage_moves (
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  old_status text NOT NULL,
  moved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, lead_id)
);

ALTER TABLE public.lead_orphan_stage_moves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lead_orphan_stage_moves FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.lead_orphan_stage_moves TO authenticated;

-- Members read their own tenant's moves; writes are migrations only.
CREATE POLICY "Users can view orphan stage moves in their tenant"
  ON public.lead_orphan_stage_moves
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.get_user_tenant_id(auth.uid())
    OR public.is_super_admin(auth.uid())
  );

WITH orphan_keys (tenant_id, stage_key) AS (
  VALUES
    ('ac7f9a3e-a042-4a64-afea-53e21a544d3d'::uuid, 'custom_1791875108109'),
    ('571dbdde-62b9-4c14-b536-30ae7a4fef81'::uuid, 'follow_up'),
    ('c9b6a6cb-1b88-49e5-bd92-94f4009da2ba'::uuid, 'custom_1770626517761'),
    ('c9b6a6cb-1b88-49e5-bd92-94f4009da2ba'::uuid, 'follow_up')
),
orphans AS (
  SELECT l.id, l.tenant_id, l.status
  FROM public.leads l
  JOIN orphan_keys k ON k.tenant_id = l.tenant_id AND k.stage_key = l.status
  WHERE NOT EXISTS (
      SELECT 1 FROM public.lead_pipeline_stages s
      WHERE s.tenant_id = l.tenant_id AND s.stage_key = l.status
    )
    AND EXISTS (
      SELECT 1 FROM public.lead_pipeline_stages s
      WHERE s.tenant_id = l.tenant_id AND s.stage_key = 'contacted' AND s.is_active
    )
),
saved AS (
  INSERT INTO public.lead_orphan_stage_moves (lead_id, tenant_id, old_status)
  SELECT id, tenant_id, status FROM orphans
  ON CONFLICT (tenant_id, lead_id) DO NOTHING
  RETURNING lead_id, tenant_id
)
UPDATE public.leads l
SET status = 'contacted'
FROM saved
WHERE l.id = saved.lead_id AND l.tenant_id = saved.tenant_id;
