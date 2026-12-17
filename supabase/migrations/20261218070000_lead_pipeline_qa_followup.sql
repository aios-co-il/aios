-- QA follow-up for #2397: validation trigger ordering, stage locking, reserved orphan key,
-- and privileged-only session bypass flags.

CREATE OR REPLACE FUNCTION public.lead_pipeline_kanban_orphan_stage_key()
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT '__aios_kanban_orphan__'::text;
$$;

COMMENT ON FUNCTION public.lead_pipeline_kanban_orphan_stage_key() IS
  'Virtual kanban column key for leads whose status is not an active pipeline stage; not a real stage_key.';

REVOKE ALL ON FUNCTION public.lead_pipeline_kanban_orphan_stage_key() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.aios_db_session_may_bypass_lead_guards()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT auth.role() = 'service_role'
    OR current_user = 'postgres'
    OR (
      coalesce(auth.role(), '') = ''
      AND session_user::text <> 'authenticator'
    );
$$;

REVOKE ALL ON FUNCTION public.aios_db_session_may_bypass_lead_guards() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.lead_pipeline_stages_reject_reserved_keys()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.stage_key = public.lead_pipeline_kanban_orphan_stage_key() THEN
    RAISE EXCEPTION 'Pipeline stage key "%" is reserved', NEW.stage_key
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lead_pipeline_stages_reject_reserved_keys() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS lead_pipeline_stages_reject_reserved_keys ON public.lead_pipeline_stages;
CREATE TRIGGER lead_pipeline_stages_reject_reserved_keys
  BEFORE INSERT OR UPDATE OF stage_key ON public.lead_pipeline_stages
  FOR EACH ROW
  EXECUTE FUNCTION public.lead_pipeline_stages_reject_reserved_keys();

CREATE OR REPLACE FUNCTION public.lead_pipeline_stages_prevent_delete_with_leads()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  active_lead_count bigint;
BEGIN
  IF current_setting('aios.allow_pipeline_stage_with_leads', true) = '1'
    AND public.aios_db_session_may_bypass_lead_guards()
  THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
      RETURN OLD;
    END IF;

    PERFORM 1
    FROM public.lead_pipeline_stages s
    WHERE s.id = OLD.id
    FOR UPDATE;

    SELECT COUNT(*)
    INTO active_lead_count
    FROM public.leads l
    WHERE l.tenant_id = OLD.tenant_id
      AND l.status = OLD.stage_key
      AND l.archived_at IS NULL;

    IF active_lead_count > 0 THEN
      RAISE EXCEPTION 'Cannot delete pipeline stage "%" while % active lead(s) are assigned to it',
        OLD.label, active_lead_count
        USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE'
    AND (NEW.stage_key IS DISTINCT FROM OLD.stage_key OR (OLD.is_active AND NOT NEW.is_active))
  THEN
    PERFORM 1
    FROM public.lead_pipeline_stages s
    WHERE s.id = OLD.id
    FOR UPDATE;

    SELECT COUNT(*)
    INTO active_lead_count
    FROM public.leads l
    WHERE l.tenant_id = OLD.tenant_id
      AND l.status = OLD.stage_key
      AND l.archived_at IS NULL;

    IF active_lead_count > 0 THEN
      RAISE EXCEPTION 'Cannot modify or deactivate pipeline stage "%" while % active lead(s) are assigned to it',
        OLD.label, active_lead_count
        USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lead_pipeline_stages_prevent_delete_with_leads() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.leads_validate_pipeline_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_tenant_id := NEW.tenant_id;
  IF v_tenant_id IS NULL THEN
    IF NEW.agency_id IS NOT NULL THEN
      SELECT a.tenant_id INTO v_tenant_id
      FROM public.agencies a
      WHERE a.id = NEW.agency_id;
    ELSIF TG_OP = 'UPDATE' THEN
      v_tenant_id := OLD.tenant_id;
    ELSIF auth.uid() IS NOT NULL THEN
      SELECT tu.tenant_id INTO v_tenant_id
      FROM public.tenant_users tu
      WHERE tu.user_id = auth.uid()
      ORDER BY tu.created_at NULLS LAST
      LIMIT 1;
    END IF;
  END IF;

  IF v_tenant_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := v_tenant_id;
  END IF;

  IF current_setting('aios.skip_lead_status_validation', true) = '1'
    AND public.aios_db_session_may_bypass_lead_guards()
  THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS NULL OR btrim(NEW.status) = '' THEN
    RAISE EXCEPTION 'Lead status is required'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.lead_pipeline_stages s
    WHERE s.tenant_id = v_tenant_id
      AND s.stage_key = NEW.status
      AND s.is_active = true
    FOR SHARE OF s
  ) THEN
    RAISE EXCEPTION 'Lead status "%" is not an active pipeline stage for tenant %',
      NEW.status, v_tenant_id
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.leads_validate_pipeline_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS leads_validate_pipeline_status ON public.leads;
DROP TRIGGER IF EXISTS zzz_leads_validate_pipeline_status ON public.leads;
CREATE TRIGGER zzz_leads_validate_pipeline_status
  BEFORE INSERT OR UPDATE OF status ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.leads_validate_pipeline_status();

DROP FUNCTION IF EXISTS public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[]);CREATE FUNCTION "public"."get_leads_by_stages"("p_tenant_id" "uuid", "p_agency_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_stages" "text"[] DEFAULT NULL::"text"[], "p_limit_per_stage" integer DEFAULT 50, "p_search_query" "text" DEFAULT NULL::"text", "p_from_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_to_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_sales_person_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_response_statuses" "text"[] DEFAULT NULL::"text"[], "p_follow_up_today" boolean DEFAULT false, "p_start_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_end_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_tag_ids" "uuid"[] DEFAULT NULL::"uuid"[], "p_offset_per_stage" integer DEFAULT 0, "p_follow_up_overdue" boolean DEFAULT false, "p_follow_up_from" date DEFAULT NULL::date, "p_follow_up_to" date DEFAULT NULL::date, "p_hide_response_statuses" "text"[] DEFAULT NULL::"text"[]) RETURNS "jsonb"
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
  orphan_stage_key text := public.lead_pipeline_kanban_orphan_stage_key();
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


  -- Orphan leads: status does not match any active pipeline stage for this tenant.
  IF p_stages IS NULL OR orphan_stage_key = ANY(p_stages) THEN
      SELECT COUNT(*)
      INTO stage_count
      FROM leads l
      WHERE l.tenant_id = p_tenant_id
        AND l.archived_at IS NULL
        AND NOT EXISTS (
          SELECT 1
          FROM public.lead_pipeline_stages s
          WHERE s.tenant_id = p_tenant_id
            AND s.is_active = true
            AND s.stage_key = l.status
        )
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
          AND NOT EXISTS (
            SELECT 1
            FROM public.lead_pipeline_stages s
            WHERE s.tenant_id = p_tenant_id
              AND s.is_active = true
              AND s.stage_key = l.status
          )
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

      IF stage_count > 0 THEN
        result := result || jsonb_build_object(
          orphan_stage_key,
          jsonb_build_object(
            'id', NULL,
            'label', 'לא משויך',
            'color', '#f59e0b',
            'sort_order', 9999,
            'leads', stage_leads,
            'total_count', stage_count
          )
        );
      END IF;
  END IF;

  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leads_by_stages(uuid, uuid[], text[], integer, text, timestamptz, timestamptz, uuid[], text[], boolean, timestamptz, timestamptz, uuid[], integer, boolean, date, date, text[]) TO authenticated, service_role;
