-- ai_usage_log was readable by every signed-in user across all tenants
-- (policy USING true), so any member saw every tenant's AI usage and cost.
-- A member now reads only the active tenant's rows; a super admin reads all.

DROP POLICY IF EXISTS "ai_usage_log_read" ON public.ai_usage_log;

-- Members read their active tenant's usage; super admins read every tenant's.
CREATE POLICY "ai_usage_log_read" ON public.ai_usage_log
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    OR public.is_super_admin((SELECT auth.uid()))
  );

-- Only the service role writes usage rows; anon never reads or writes them.
REVOKE ALL ON TABLE public.ai_usage_log FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.ai_usage_log FROM authenticated;
