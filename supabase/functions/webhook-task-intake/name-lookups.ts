import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { TaskPayload } from "./task-payload.ts";

export type TaskLinks = {
  campaignerId: string | null;
  clientId: string | null;
  leadId: string | null;
  salesPersonId: string | null;
};

/** First row of `table` in the tenant whose `column` contains `name`. */
async function idByName(
  supabase: SupabaseClient,
  tenantId: string,
  table: string,
  column: string,
  name: string,
): Promise<string | null> {
  const { data } = await supabase
    .from(table)
    .select(`id, ${column}`)
    .eq("tenant_id", tenantId)
    .ilike(column, `%${name}%`)
    .limit(1)
    .maybeSingle();
  return data ? (data as unknown as { id: string }).id : null;
}

/**
 * The task's campaigner, client, lead and sales person: the id the caller sent,
 * else the first name match inside the tenant.
 */
export async function resolveTaskLinks(
  supabase: SupabaseClient,
  tenantId: string,
  payload: TaskPayload,
): Promise<TaskLinks> {
  let campaignerId: string | null = payload.campaigner_id || null;
  if (!campaignerId && payload.campaigner_name && tenantId) {
    campaignerId = await idByName(
      supabase,
      tenantId,
      "campaigners",
      "full_name",
      payload.campaigner_name,
    );
  }
  let clientId: string | null = payload.client_id || null;
  if (!clientId && payload.client_name && tenantId) {
    clientId = await idByName(
      supabase,
      tenantId,
      "clients",
      "name",
      payload.client_name,
    );
  }
  let leadId: string | null = payload.lead_id || null;
  if (!leadId && payload.lead_name && tenantId) {
    leadId = await idByName(
      supabase,
      tenantId,
      "leads",
      "company_name",
      payload.lead_name,
    );
  }
  let salesPersonId: string | null = payload.sales_person_id || null;
  if (!salesPersonId && payload.sales_person_name && tenantId) {
    salesPersonId = await idByName(
      supabase,
      tenantId,
      "sales_people",
      "full_name",
      payload.sales_person_name,
    );
  }
  return { campaignerId, clientId, leadId, salesPersonId };
}
