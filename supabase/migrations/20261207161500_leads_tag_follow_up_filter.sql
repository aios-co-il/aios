-- The tag-filtered leads table (get_leads_by_tags, count_leads_by_tags) ignored
-- the follow-up filter, so "today" or "overdue" with a tag showed every tagged
-- lead. Both take the same p_follow_up_today / p_follow_up_overdue as
-- get_leads_by_stages (Israeli day); with neither set they return what they
-- did before. EXECUTE moves off PUBLIC and anon, since the app calls them signed in.

DROP FUNCTION IF EXISTS public.count_leads_by_tags(uuid, uuid[], uuid[]);
DROP FUNCTION IF EXISTS public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer);

-- Number of leads carrying any of the tags, for the tag-filtered table.
CREATE FUNCTION public.count_leads_by_tags(
  p_tenant_id uuid,
  p_tag_ids uuid[],
  p_agency_ids uuid[] DEFAULT NULL,
  p_follow_up_today boolean DEFAULT false,
  p_follow_up_overdue boolean DEFAULT false
) RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COUNT(DISTINCT l.id)::INTEGER
  FROM leads l
  INNER JOIN chat_contact_tags cct ON cct.lead_id = l.id
  WHERE cct.tag_id = ANY(p_tag_ids)
    AND cct.tenant_id = p_tenant_id
    AND l.archived_at IS NULL
    AND (
      l.tenant_id = p_tenant_id
      OR (p_agency_ids IS NOT NULL AND l.agency_id = ANY(p_agency_ids))
    )
    AND (
      NOT (p_follow_up_today OR p_follow_up_overdue)
      OR (p_follow_up_today AND l.follow_up_date = (now() AT TIME ZONE 'Asia/Jerusalem')::date)
      OR (p_follow_up_overdue AND l.follow_up_date < (now() AT TIME ZONE 'Asia/Jerusalem')::date)
    );
$$;

REVOKE ALL ON FUNCTION public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_leads_by_tags(uuid, uuid[], uuid[], boolean, boolean) TO authenticated, service_role;

-- One page of leads carrying any of the tags, for the tag-filtered table.
CREATE FUNCTION public.get_leads_by_tags(
  p_tenant_id uuid,
  p_tag_ids uuid[],
  p_agency_ids uuid[] DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0,
  p_follow_up_today boolean DEFAULT false,
  p_follow_up_overdue boolean DEFAULT false
) RETURNS SETOF public.leads
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT l.*
  FROM leads l
  INNER JOIN chat_contact_tags cct ON cct.lead_id = l.id
  WHERE cct.tag_id = ANY(p_tag_ids)
    AND cct.tenant_id = p_tenant_id
    AND l.archived_at IS NULL
    AND (
      l.tenant_id = p_tenant_id
      OR (p_agency_ids IS NOT NULL AND l.agency_id = ANY(p_agency_ids))
    )
    AND (
      NOT (p_follow_up_today OR p_follow_up_overdue)
      OR (p_follow_up_today AND l.follow_up_date = (now() AT TIME ZONE 'Asia/Jerusalem')::date)
      OR (p_follow_up_overdue AND l.follow_up_date < (now() AT TIME ZONE 'Asia/Jerusalem')::date)
    )
  ORDER BY l.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

REVOKE ALL ON FUNCTION public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leads_by_tags(uuid, uuid[], uuid[], integer, integer, boolean, boolean) TO authenticated, service_role;
