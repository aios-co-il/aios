-- AI usage screen: spend per day, use (source) and model, read from ai_usage_log and from
-- Carmen's agent turns in agent_action_log (run-ai-agent writes its model and cost there).
-- A super admin sees the whole system, rows without a tenant included; an org owner or admin
-- sees only the rows of their active org. Days run on Israel time.

-- Sums AI calls by day, source and model for the caller's scope; refuses anyone else.
CREATE OR REPLACE FUNCTION public.ai_usage_summary(p_days integer DEFAULT 30)
RETURNS TABLE (
  day date,
  source text,
  model text,
  calls bigint,
  tokens_in bigint,
  tokens_out bigint,
  cost_usd numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_all boolean := public.is_super_admin(auth.uid());
  v_tenant uuid := public.get_effective_tenant_id();
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 90));
BEGIN
  IF NOT v_all AND (v_tenant IS NULL OR NOT public.caller_is_tenant_admin(v_tenant)) THEN
    RAISE EXCEPTION 'ai usage is for org owners and admins' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH usage_rows AS (
    SELECT l.created_at, l.tenant_id, l.source, l.model, l.tokens_in, l.tokens_out, l.cost_usd
    FROM public.ai_usage_log l
    WHERE l.created_at >= v_since
      AND (v_all OR l.tenant_id = v_tenant)
    UNION ALL
    SELECT a.created_at, a.tenant_id,
      'carmen:' || coalesce(nullif(a.action_details ->> 'surface', ''), 'agent'),
      a.model, a.tokens_in, a.tokens_out, a.cost_usd
    FROM public.agent_action_log a
    WHERE a.action_type = 'agent_turn'
      AND a.created_at >= v_since
      AND (v_all OR a.tenant_id = v_tenant)
  )
  SELECT
    (u.created_at AT TIME ZONE 'Asia/Jerusalem')::date,
    u.source,
    coalesce(u.model, ''),
    count(*),
    coalesce(sum(u.tokens_in), 0)::bigint,
    coalesce(sum(u.tokens_out), 0)::bigint,
    coalesce(sum(u.cost_usd), 0)
  FROM usage_rows u
  GROUP BY 1, 2, 3
  ORDER BY 1 DESC, 7 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.ai_usage_summary(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_summary(integer) TO authenticated, service_role;
