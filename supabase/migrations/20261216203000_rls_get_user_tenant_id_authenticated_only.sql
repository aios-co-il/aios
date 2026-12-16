-- Follow-up to get_user_tenant_id anon revoke (#2326): stop evaluating the helper under anon-facing RLS,
-- deterministic tenant ordering, and block cross-user RPC lookup for JWT callers.

CREATE OR REPLACE FUNCTION public.get_user_tenant_id(_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _jwt_role text;
  _caller uuid;
BEGIN
  IF _user_id IS NULL THEN
    RETURN NULL;
  END IF;

  _jwt_role := coalesce(auth.jwt() ->> 'role', '');
  _caller := auth.uid();

  IF _jwt_role <> 'service_role'
     AND _caller IS DISTINCT FROM _user_id
     AND NOT (_caller IS NULL AND session_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NULL;
  END IF;

  RETURN (
    SELECT tenant_id
    FROM (
      SELECT tenant_id, 0 AS ord
      FROM public.user_active_tenant
      WHERE user_id = _user_id
      UNION ALL
      SELECT tenant_id, 1 AS ord
      FROM (
        SELECT tenant_id
        FROM public.tenant_users
        WHERE user_id = _user_id
        ORDER BY created_at ASC, tenant_id ASC
        LIMIT 1
      ) fallback
    ) ranked
    ORDER BY ord ASC, tenant_id ASC
    LIMIT 1
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO service_role;


-- Policies that call get_user_tenant_id apply to authenticated callers only.
ALTER POLICY "Authenticated users can delete agencies" ON public.agencies TO authenticated;
ALTER POLICY "Authenticated users can delete clients" ON public.clients TO authenticated;
ALTER POLICY "Authenticated users can insert agencies" ON public.agencies TO authenticated;
ALTER POLICY "Authenticated users can insert clients" ON public.clients TO authenticated;
ALTER POLICY "Authenticated users can update agencies" ON public.agencies TO authenticated;
ALTER POLICY "Delete snapshots in tenant or shared agency" ON public.seo_call_snapshots TO authenticated;
ALTER POLICY "Insert snapshots in tenant or shared agency" ON public.seo_call_snapshots TO authenticated;
ALTER POLICY "Owners can create templates from their tenant" ON public.tenant_templates TO authenticated;
ALTER POLICY "Owners can delete lead_sales_people" ON public.lead_sales_people TO authenticated;
ALTER POLICY "Owners can delete tenant logo" ON storage.objects TO authenticated;
ALTER POLICY "Owners can delete their templates" ON public.tenant_templates TO authenticated;
ALTER POLICY "Owners can insert lead_sales_people" ON public.lead_sales_people TO authenticated;
ALTER POLICY "Owners can manage agencies in their tenant" ON public.agencies TO authenticated;
ALTER POLICY "Owners can manage all tables in tenant" ON public.crm_tables TO authenticated;
ALTER POLICY "Owners can manage automations" ON public.automations TO authenticated;
ALTER POLICY "Owners can manage custom_fields" ON public.custom_fields TO authenticated;
ALTER POLICY "Owners can manage fields" ON public.crm_fields TO authenticated;
ALTER POLICY "Owners can manage integration sharing" ON public.integration_tenant_access TO authenticated;
ALTER POLICY "Owners can manage menu_items" ON public.menu_items TO authenticated;
ALTER POLICY "Owners can manage pipeline stages" ON public.lead_pipeline_stages TO authenticated;
ALTER POLICY "Owners can manage statuses" ON public.lead_statuses TO authenticated;
ALTER POLICY "Owners can manage tags in their tenant" ON public.chat_tags TO authenticated;
ALTER POLICY "Owners can manage their tenant agency access" ON public.agency_tenant_access TO authenticated;
ALTER POLICY "Owners can update blocked status" ON public.chat_messages TO authenticated;
ALTER POLICY "Owners can update lead_sales_people" ON public.lead_sales_people TO authenticated;
ALTER POLICY "Owners can update menu_items" ON public.menu_items TO authenticated;
ALTER POLICY "Owners can update tenant logo" ON storage.objects TO authenticated;
ALTER POLICY "Owners can update their templates" ON public.tenant_templates TO authenticated;
ALTER POLICY "Owners can upload tenant logo" ON storage.objects TO authenticated;
ALTER POLICY "Owners can view tenant_users in their tenant" ON public.tenant_users TO authenticated;
ALTER POLICY "Owners view all agencies in tenant" ON public.agencies TO authenticated;
ALTER POLICY "Read snapshots in tenant or shared agency" ON public.seo_call_snapshots TO authenticated;
ALTER POLICY "SEO users view SEO-tagged clients" ON public.clients TO authenticated;
ALTER POLICY "Sales people can view clients from their agencies" ON public.clients TO authenticated;
ALTER POLICY "Team managers can manage their tables" ON public.crm_tables TO authenticated;
ALTER POLICY "Team managers can view client_onboarding from managed agencies" ON public.client_onboarding TO authenticated;
ALTER POLICY "Tenant isolation for automation_executions" ON public.automation_executions TO authenticated;
ALTER POLICY "Tenant isolation for integration_health" ON public.integration_health TO authenticated;
ALTER POLICY "Tenant isolation for job_queue" ON public.job_queue TO authenticated;
ALTER POLICY "Tenant isolation for processed_events" ON public.processed_events TO authenticated;
ALTER POLICY "Tenant isolation for rate_limits" ON public.tenant_rate_limits TO authenticated;
ALTER POLICY "Tenant members read maskyoo settings" ON public.maskyoo_settings TO authenticated;
ALTER POLICY "Tenant owners can update their tenant_settings" ON public.tenant_settings TO authenticated;
ALTER POLICY "Tenant owners can view their tenant_settings" ON public.tenant_settings TO authenticated;
ALTER POLICY "Tenant owners manage maskyoo settings" ON public.maskyoo_settings TO authenticated;
ALTER POLICY "Update snapshots in tenant or shared agency" ON public.seo_call_snapshots TO authenticated;
ALTER POLICY "Users and admins can manage contact tags" ON public.chat_contact_tags TO authenticated;
ALTER POLICY "Users can assign campaigners to accessible agencies" ON public.campaigner_agencies TO authenticated;
ALTER POLICY "Users can create client updates in their tenant" ON public.client_updates TO authenticated;
ALTER POLICY "Users can create expense_payments in their tenant" ON public.expense_payments TO authenticated;
ALTER POLICY "Users can create history through project" ON public.rank_tracking_history TO authenticated;
ALTER POLICY "Users can create income_payments in their tenant" ON public.income_payments TO authenticated;
ALTER POLICY "Users can create keywords through project" ON public.rank_tracking_keywords TO authenticated;
ALTER POLICY "Users can create rank tracking projects in their tenant" ON public.rank_tracking_projects TO authenticated;
ALTER POLICY "Users can create sync jobs in their tenant" ON public.sync_jobs TO authenticated;
ALTER POLICY "Users can create tasks in accessible agencies" ON public.tasks TO authenticated;
ALTER POLICY "Users can delete campaigner_agencies" ON public.campaigner_agencies TO authenticated;
ALTER POLICY "Users can delete expense_payments in their tenant" ON public.expense_payments TO authenticated;
ALTER POLICY "Users can delete financial data in their tenant" ON public.client_tenant_financial_data TO authenticated;
ALTER POLICY "Users can delete income_payments in their tenant" ON public.income_payments TO authenticated;
ALTER POLICY "Users can delete keywords through project" ON public.rank_tracking_keywords TO authenticated;
ALTER POLICY "Users can delete one_time_incomes in their tenant" ON public.one_time_incomes TO authenticated;
ALTER POLICY "Users can delete own conversations" ON public.ai_conversations TO authenticated;
ALTER POLICY "Users can delete products in their tenant" ON public.products TO authenticated;
ALTER POLICY "Users can delete rank tracking projects in their tenant" ON public.rank_tracking_projects TO authenticated;
ALTER POLICY "Users can delete tasks in accessible agencies" ON public.tasks TO authenticated;
ALTER POLICY "Users can delete their own connection messages" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can delete tracking configs in their tenant" ON public.site_tracking_configs TO authenticated;
ALTER POLICY "Users can delete zoom recordings in their tenant" ON public.zoom_recordings TO authenticated;
ALTER POLICY "Users can insert chat_messages in their tenant" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can insert financial data in their tenant" ON public.client_tenant_financial_data TO authenticated;
ALTER POLICY "Users can insert import_history in their tenant" ON public.import_history TO authenticated;
ALTER POLICY "Users can insert one_time_incomes in their tenant" ON public.one_time_incomes TO authenticated;
ALTER POLICY "Users can insert own conversations" ON public.ai_conversations TO authenticated;
ALTER POLICY "Users can insert products in their tenant" ON public.products TO authenticated;
ALTER POLICY "Users can insert their own connection messages" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can insert their own presets" ON public.lead_filter_presets TO authenticated;
ALTER POLICY "Users can insert tracking configs in their tenant" ON public.site_tracking_configs TO authenticated;
ALTER POLICY "Users can insert zoom recordings in their tenant" ON public.zoom_recordings TO authenticated;
ALTER POLICY "Users can manage alerts through project" ON public.rank_tracking_alerts TO authenticated;
ALTER POLICY "Users can manage competitors through project" ON public.rank_tracking_competitors TO authenticated;
ALTER POLICY "Users can manage groups in their tenant" ON public.whatsapp_groups TO authenticated;
ALTER POLICY "Users can manage records in their tenant" ON public.crm_records TO authenticated;
ALTER POLICY "Users can manage tags in their tenant" ON public.chat_tags TO authenticated;
ALTER POLICY "Users can share their own calendar" ON public.calendar_shares TO authenticated;
ALTER POLICY "Users can update campaigner_agencies" ON public.campaigner_agencies TO authenticated;
ALTER POLICY "Users can update chat_messages in their tenant" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can update keywords through project" ON public.rank_tracking_keywords TO authenticated;
ALTER POLICY "Users can update one_time_incomes in their tenant" ON public.one_time_incomes TO authenticated;
ALTER POLICY "Users can update own conversations" ON public.ai_conversations TO authenticated;
ALTER POLICY "Users can update products in their tenant" ON public.products TO authenticated;
ALTER POLICY "Users can update rank tracking projects in their tenant" ON public.rank_tracking_projects TO authenticated;
ALTER POLICY "Users can update sync jobs in their tenant" ON public.sync_jobs TO authenticated;
ALTER POLICY "Users can update tasks in accessible agencies" ON public.tasks TO authenticated;
ALTER POLICY "Users can update their own connection messages" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can update tracking configs in their tenant" ON public.site_tracking_configs TO authenticated;
ALTER POLICY "Users can update zoom recordings in their tenant" ON public.zoom_recordings TO authenticated;
ALTER POLICY "Users can view alert logs through alert" ON public.rank_tracking_alert_logs TO authenticated;
ALTER POLICY "Users can view alerts through project" ON public.rank_tracking_alerts TO authenticated;
ALTER POLICY "Users can view automation logs in their tenant" ON public.automation_logs TO authenticated;
ALTER POLICY "Users can view automations in their tenant" ON public.automations TO authenticated;
ALTER POLICY "Users can view campaigner_agencies" ON public.campaigner_agencies TO authenticated;
ALTER POLICY "Users can view campaigners in their active tenant" ON public.campaigners TO authenticated;
ALTER POLICY "Users can view competitors through project" ON public.rank_tracking_competitors TO authenticated;
ALTER POLICY "Users can view contact tags in their tenant" ON public.chat_contact_tags TO authenticated;
ALTER POLICY "Users can view events in their tenant" ON public.site_events TO authenticated;
ALTER POLICY "Users can view expense_payments in their tenant" ON public.expense_payments TO authenticated;
ALTER POLICY "Users can view fields" ON public.crm_fields TO authenticated;
ALTER POLICY "Users can view groups in their tenant" ON public.whatsapp_groups TO authenticated;
ALTER POLICY "Users can view history through project" ON public.rank_tracking_history TO authenticated;
ALTER POLICY "Users can view import_history in their tenant" ON public.import_history TO authenticated;
ALTER POLICY "Users can view income_payments in their tenant" ON public.income_payments TO authenticated;
ALTER POLICY "Users can view integration access for their tenant" ON public.integration_tenant_access TO authenticated;
ALTER POLICY "Users can view keywords through project" ON public.rank_tracking_keywords TO authenticated;
ALTER POLICY "Users can view lead_sales_people in their tenant" ON public.lead_sales_people TO authenticated;
ALTER POLICY "Users can view menu_items in their tenant" ON public.menu_items TO authenticated;
ALTER POLICY "Users can view one_time_incomes in their tenant" ON public.one_time_incomes TO authenticated;
ALTER POLICY "Users can view own conversations in their tenant" ON public.ai_conversations TO authenticated;
ALTER POLICY "Users can view pageviews in their tenant" ON public.site_pageviews TO authenticated;
ALTER POLICY "Users can view pipeline stages in their tenant" ON public.lead_pipeline_stages TO authenticated;
ALTER POLICY "Users can view products in their tenant" ON public.products TO authenticated;
ALTER POLICY "Users can view rank tracking projects in their tenant" ON public.rank_tracking_projects TO authenticated;
ALTER POLICY "Users can view records in their tenant" ON public.crm_records TO authenticated;
ALTER POLICY "Users can view sessions in their tenant" ON public.site_sessions TO authenticated;
ALTER POLICY "Users can view statuses in their tenant" ON public.lead_statuses TO authenticated;
ALTER POLICY "Users can view sync jobs in their tenant" ON public.sync_jobs TO authenticated;
ALTER POLICY "Users can view tags in their tenant" ON public.chat_tags TO authenticated;
ALTER POLICY "Users can view tasks for their leads" ON public.tasks TO authenticated;
ALTER POLICY "Users can view templates from their tenant or public templates" ON public.tenant_templates TO authenticated;
ALTER POLICY "Users can view tenant presets" ON public.lead_filter_presets TO authenticated;
ALTER POLICY "Users can view their own connection messages" ON public.chat_messages TO authenticated;
ALTER POLICY "Users can view their tenant agency access" ON public.agency_tenant_access TO authenticated;
ALTER POLICY "Users can view tracking configs in their tenant" ON public.site_tracking_configs TO authenticated;
ALTER POLICY "Users can view visitors in their tenant" ON public.site_visitors TO authenticated;
ALTER POLICY "Users can view zoom recordings in their tenant" ON public.zoom_recordings TO authenticated;
ALTER POLICY "broadcast media tenant delete" ON storage.objects TO authenticated;
ALTER POLICY "broadcast media tenant upload" ON storage.objects TO authenticated;
ALTER POLICY "tenant members delete invoice_uploads" ON public.invoice_uploads TO authenticated;
ALTER POLICY "tenant members insert invoice_uploads" ON public.invoice_uploads TO authenticated;
ALTER POLICY "tenant members update invoice_uploads" ON public.invoice_uploads TO authenticated;
ALTER POLICY "tenant members view invoice_uploads" ON public.invoice_uploads TO authenticated;
ALTER POLICY "tenant_read_woo_customers" ON public.woocommerce_customers TO authenticated;
ALTER POLICY "tenant_read_woo_orders" ON public.woocommerce_orders TO authenticated;
ALTER POLICY "tenant_read_woo_products" ON public.woocommerce_products TO authenticated;
ALTER POLICY "tenant_read_woo_sync_log" ON public.woocommerce_sync_log TO authenticated;
