import { skipToken, useQuery } from "@tanstack/react-query";

import { useCrossTenantAgencyIds } from "@/hooks/useCrossTenantAgencyIds";
import { supabase } from "@/integrations/supabase/client";
import { fetchActiveCampaigners } from "@/lib/taskCampaigners";

/**
 * Loads what the open task detail shows: its lead, the client, lead and
 * campaigner options, the task's collaborators and its updates.
 */
export function useTaskDetailLookups(
  tenantId: string | null | undefined,
  taskId: string | undefined,
  leadId: string,
  isActive: boolean,
) {
  const { crossTenantAgencyIds } = useCrossTenantAgencyIds();
  const forTenant = tenantId && isActive ? tenantId : null;
  const forTask = taskId && isActive ? taskId : null;

  // Fetch full lead data for viewing
  const { data: fullLeadData } = useQuery({
    queryKey: ["lead-detail-for-task", leadId],
    queryFn: leadId && isActive ? () => fetchLead(leadId) : skipToken,
  });

  const { data: clients } = useQuery({
    queryKey: ["clients-for-tasks", tenantId, crossTenantAgencyIds],
    queryFn: forTenant
      ? () => fetchClients(forTenant, crossTenantAgencyIds)
      : skipToken,
  });

  const { data: leads } = useQuery({
    queryKey: ["leads-for-tasks", tenantId],
    queryFn: forTenant ? () => fetchLeads(forTenant) : skipToken,
  });

  // Campaigners for the assignee and collaborators
  const { data: campaigners } = useQuery({
    queryKey: [
      "campaigners-for-tasks",
      tenantId,
      crossTenantAgencyIds.join(","),
    ],
    queryFn: forTenant
      ? () => fetchActiveCampaigners(forTenant, crossTenantAgencyIds)
      : skipToken,
  });

  const { data: collaborators } = useQuery({
    queryKey: ["task-collaborators", taskId],
    queryFn: forTask
      ? async () => {
          const { data } = await supabase
            .from("task_collaborators")
            .select("id, campaigner_id, campaigners(full_name)")
            .eq("task_id", forTask);
          return data || [];
        }
      : skipToken,
  });

  const { data: updates } = useQuery({
    queryKey: ["task-updates", taskId],
    queryFn: forTask
      ? async () => {
          const { data } = await supabase
            .from("task_updates")
            .select("*, profiles(full_name)")
            .eq("task_id", forTask)
            .order("created_at", { ascending: false });
          return data || [];
        }
      : skipToken,
  });

  return { fullLeadData, clients, leads, campaigners, collaborators, updates };
}

export type TaskDetailLookups = ReturnType<typeof useTaskDetailLookups>;

/** The full lead row, for the lead dialog. */
async function fetchLead(leadId: string) {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** Clients of this tenant and of agencies shared with it, by name. */
async function fetchClients(
  tenantId: string,
  crossTenantAgencyIds: Array<string>,
) {
  let query = supabase.from("clients").select("id, name");
  if (crossTenantAgencyIds.length > 0) {
    query = query.or(
      `tenant_id.eq.${tenantId},agency_id.in.(${crossTenantAgencyIds.join(",")})`,
    );
  } else {
    query = query.filter("tenant_id", "eq", tenantId);
  }
  const { data } = await query.order("name");
  return data || [];
}

/** The tenant's leads, by company name. */
async function fetchLeads(tenantId: string) {
  const { data } = await supabase
    .from("leads")
    .select("id, company_name")
    .filter("tenant_id", "eq", tenantId)
    .order("company_name");
  return data || [];
}
