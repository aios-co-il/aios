/** Reads every lead of the tenant that has a phone, a page at a time. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const PAGE_SIZE = 1000;

/** A leads row as the merge reads it. */
export type LeadRow = {
  id: string;
  company_name: string;
  phone: string | null;
  status: string;
  response_status: string | null;
  created_at: string;
  updated_at: string;
};

/** All the tenant's leads with a non-empty phone; a failed page throws. */
export async function readTenantLeads(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<Array<LeadRow>> {
  let allLeads: Array<LeadRow> = [];
  let from = 0;
  while (true) {
    const { data: pageLeads, error: pageError } = await supabase
      .from("leads")
      .select(
        "id, company_name, phone, status, response_status, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .not("phone", "is", null)
      .neq("phone", "")
      .range(from, from + PAGE_SIZE - 1);
    if (pageError) {
      throw pageError;
    }
    if (!pageLeads || pageLeads.length === 0) {
      break;
    }
    allLeads = [...allLeads, ...(pageLeads as Array<LeadRow>)];
    if (pageLeads.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }
  return allLeads;
}
