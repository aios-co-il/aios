import { isCampaignRole } from "../../../_shared/client-team/campaign-role.ts";

/** The people a task notification is about: its client and its assignee. */
export type TaskAssignee = {
  client: any;
  campaignerId: string | null;
  campaigner: any;
  salesPerson: any;
};

/**
 * The task's client, then its campaigner (the override, the task's own, or
 * the client's current campaign-role teammate) or else its sales person.
 */
export async function readTaskAssignee(
  supabase: any,
  task: any,
  overrideCampaignerId: string,
): Promise<TaskAssignee> {
  // The client is the source of truth for the Carmen identity. A task can be
  // created while an owner is viewing another tenant, or for a cross-tenant
  // agency, so tasks.tenant_id is not reliable enough for outbound routing.
  let client: any = null;
  if (task.client_id) {
    const { data, error: clientError } = await supabase
      .from("clients")
      .select("id, name, tenant_id")
      .eq("id", task.client_id)
      .maybeSingle();
    if (clientError) {
      throw clientError;
    }
    client = data;
  }
  if (!(client?.tenant_id || task.tenant_id)) {
    return { client, campaignerId: null, campaigner: null, salesPerson: null };
  }

  let campaignerId = overrideCampaignerId || task.campaigner_id;
  if (!campaignerId && !task.sales_person_id && client?.id) {
    campaignerId = await clientTeamCampaignerId(supabase, client.id);
  }
  let campaigner: any = null;
  if (campaignerId) {
    const { data, error: campaignerError } = await supabase
      .from("campaigners")
      .select("id, full_name, phone, active, tenant_id")
      .eq("id", campaignerId)
      .maybeSingle();
    if (campaignerError) {
      throw campaignerError;
    }
    campaigner = data;
  }
  let salesPerson: any = null;
  if (!campaigner && task.sales_person_id) {
    const { data, error: salesPersonError } = await supabase
      .from("sales_people")
      .select("id, full_name, phone, active, tenant_id")
      .eq("id", task.sales_person_id)
      .maybeSingle();
    if (salesPersonError) {
      throw salesPersonError;
    }
    salesPerson = data;
  }
  return { client, campaignerId, campaigner, salesPerson };
}

/** The client's current teammate in a campaign role, else its first teammate. */
async function clientTeamCampaignerId(
  supabase: any,
  clientId: string,
): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: team } = await supabase
    .from("client_team")
    .select("campaigner_id, role_on_account, start_date, end_date, created_at")
    .eq("client_id", clientId)
    .or(`start_date.is.null,start_date.lte.${today}`)
    .or(`end_date.is.null,end_date.gte.${today}`)
    .order("created_at", { ascending: true });
  const preferred = (team || []).find((row: any) =>
    isCampaignRole(row.role_on_account),
  );
  return preferred?.campaigner_id || team?.[0]?.campaigner_id || null;
}
