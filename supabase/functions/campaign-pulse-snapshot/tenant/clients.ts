/* eslint-disable @typescript-eslint/no-explicit-any */
import { agencyFilter } from "./agencies.ts";

/** The active clients of the org's agencies, by name, or the read error. */
export async function loadActiveClients(
  supabase: any,
  agencyIds: Array<string>,
): Promise<{ clients: Array<any> } | { error: string }> {
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select(
      "id, name, tenant_id, agency_id, is_ecommerce, services, pulse_no_results_days, agencies(name)",
    )
    .in("agency_id", agencyFilter(agencyIds))
    .eq("status", "active")
    .order("name");
  if (clientsError) {
    return { error: clientsError.message };
  }
  return { clients: clients || [] };
}
