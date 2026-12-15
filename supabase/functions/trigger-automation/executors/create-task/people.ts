// Who a new task belongs to: its agency, campaigner, sales person, client
// and lead, from the data, the step's defaults, or the tenant's rows.
import { idByName } from "./name-lookup.ts";

/** The data's agency, the step default, or the tenant's first active agency. */
export async function taskAgencyId(
  supabase: any,
  data: any,
  defaultAgencyId: unknown,
  tenantId: string,
) {
  let agencyId = data.agency_id || defaultAgencyId || null;
  if (!agencyId) {
    const { data: agency } = await supabase
      .from("agencies")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    agencyId = agency?.id;
  }
  if (!agencyId) {
    throw new Error("לא נמצאה סוכנות בארגון");
  }
  return agencyId;
}

/** An id from the data, or the row its name points to, or `fallback`. */
async function linkedId(
  supabase: any,
  tenantId: string,
  id: unknown,
  name: unknown,
  lookup: { table: string; column: string },
) {
  let found = id || null;
  if (!found && name) {
    found =
      (await idByName(
        supabase,
        lookup.table,
        lookup.column,
        tenantId,
        `${name}`,
      )) ?? found;
  }
  return found;
}

/** The campaigner, sales person, client and lead a new task links to. */
export async function taskLinks(
  supabase: any,
  data: any,
  defaultCampaignerId: unknown,
  tenantId: string,
) {
  const campaignerId = await linkedId(
    supabase,
    tenantId,
    data.campaigner_id || defaultCampaignerId,
    data.campaigner_name,
    { table: "campaigners", column: "full_name" },
  );
  const salesPersonId = await linkedId(
    supabase,
    tenantId,
    data.sales_person_id,
    data.sales_person_name,
    { table: "sales_people", column: "full_name" },
  );
  const clientId = await linkedId(
    supabase,
    tenantId,
    data.client_id,
    data.client_name,
    { table: "clients", column: "name" },
  );
  const leadId = await linkedId(
    supabase,
    tenantId,
    data.lead_id,
    data.lead_name,
    { table: "leads", column: "company_name" },
  );
  return { campaignerId, salesPersonId, clientId, leadId };
}
