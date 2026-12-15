-- The leads screen's date range filtered only by creation time, so a lead
-- set to come back on a day ("תאריך לחזרה") could not be found by that day,
-- and with a tag filter the range was ignored. The lead RPCs now take
-- p_follow_up_from / p_follow_up_to (Israeli calendar days), and the tag RPCs
-- also take the creation range. The signatures change, so the old ones are
-- dropped first; the tenant guard and grants stay as before.

DROP FUNCTION IF EXISTS public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean);
DROP FUNCTION IF EXISTS public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean);
DROP FUNCTION IF EXISTS public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean);

-- Kanban leads per pipeline stage, with counts, for the leads screen filters;
-- p_follow_up_from / p_follow_up_to limit the follow-up day ("תאריך לחזרה").
CREATE FUNCTION "public"."get_leads_by_stages"("p_tenant_id" "uuid", "p_agency_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_stages" "text"[] DEFAULT NULL::"text"[], "p_limit_per_stage" integer DEFAULT 50, "p_search_query" "text" DEFAULT NULL::"text", "p_from_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_to_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_sales_person_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_response_statuses" "text"[] DEFAULT NULL::"text"[], "p_follow_up_today" boolean DEFAULT false, "p_start_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_end_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_tag_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_offset_per_stage" integer DEFAULT 0, "p_follow_up_overdue" boolean DEFAULT false, "p_follow_up_from" date DEFAULT NULL::date, "p_follow_up_to" date DEFAULT NULL::date) RETURNS "jsonb"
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

REVOKE ALL ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date) TO authenticated, service_role;

-- Number of leads carrying any of the tags, for the tag-filtered table,
-- limited by the same creation or follow-up range as the untagged list.
CREATE FUNCTION public.count_leads_by_tags(
  p_tenant_id uuid,
  p_tag_ids uuid[],
  p_agency_ids uuid[] DEFAULT NULL,
  p_follow_up_today boolean DEFAULT false,
  p_follow_up_overdue boolean DEFAULT false,
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_follow_up_from date DEFAULT NULL,
  p_follow_up_to date DEFAULT NULL
) RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COUNT(DISTINCT l.id)::INTEGER
  FROM leads l
  INNER JOIN chat_contact_tags cct ON cct.lead_id = l.id
  WHERE public.require_tenant_reader(p_tenant_id)
    AND cct.tag_id = ANY(p_tag_ids)
    AND cct.tenant_id = p_tenant_id
    AND l.archived_at IS NULL
    AND (
      l.tenant_id = p_tenant_id
      OR (
        p_agency_ids IS NOT NULL
        AND l.agency_id = ANY(p_agency_ids)
        AND public.user_has_cross_tenant_agency_access(auth.uid(), l.agency_id)
      )
    )
    AND (
      NOT (p_follow_up_today OR p_follow_up_overdue)
      OR (p_follow_up_today AND l.follow_up_date = (now() AT TIME ZONE 'Asia/Jerusalem')::date)
      OR (p_follow_up_overdue AND l.follow_up_date < (now() AT TIME ZONE 'Asia/Jerusalem')::date)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date)
    AND (p_follow_up_from IS NULL OR l.follow_up_date >= p_follow_up_from)
    AND (p_follow_up_to IS NULL OR l.follow_up_date <= p_follow_up_to);
$$;

REVOKE ALL ON FUNCTION public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean, timestamptz, timestamptz, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean, timestamptz, timestamptz, date, date) TO authenticated, service_role;

-- One page of leads carrying any of the tags, for the tag-filtered table,
-- limited by the same creation or follow-up range as the untagged list.
CREATE FUNCTION public.get_leads_by_tags(
  p_tenant_id uuid,
  p_tag_ids uuid[],
  p_agency_ids uuid[] DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0,
  p_follow_up_today boolean DEFAULT false,
  p_follow_up_overdue boolean DEFAULT false,
  p_start_date timestamptz DEFAULT NULL,
  p_end_date timestamptz DEFAULT NULL,
  p_follow_up_from date DEFAULT NULL,
  p_follow_up_to date DEFAULT NULL
) RETURNS SETOF public.leads
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT l.*
  FROM leads l
  INNER JOIN chat_contact_tags cct ON cct.lead_id = l.id
  WHERE public.require_tenant_reader(p_tenant_id)
    AND cct.tag_id = ANY(p_tag_ids)
    AND cct.tenant_id = p_tenant_id
    AND l.archived_at IS NULL
    AND (
      l.tenant_id = p_tenant_id
      OR (
        p_agency_ids IS NOT NULL
        AND l.agency_id = ANY(p_agency_ids)
        AND public.user_has_cross_tenant_agency_access(auth.uid(), l.agency_id)
      )
    )
    AND (
      NOT (p_follow_up_today OR p_follow_up_overdue)
      OR (p_follow_up_today AND l.follow_up_date = (now() AT TIME ZONE 'Asia/Jerusalem')::date)
      OR (p_follow_up_overdue AND l.follow_up_date < (now() AT TIME ZONE 'Asia/Jerusalem')::date)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date)
    AND (p_follow_up_from IS NULL OR l.follow_up_date >= p_follow_up_from)
    AND (p_follow_up_to IS NULL OR l.follow_up_date <= p_follow_up_to)
  ORDER BY l.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

REVOKE ALL ON FUNCTION public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean, timestamptz, timestamptz, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean, timestamptz, timestamptz, date, date) TO authenticated, service_role;
