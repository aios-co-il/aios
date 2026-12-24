import type { DbClient } from "../../_shared/supabase-clients.ts";

/** Leads shared with a salesperson beyond their own that one request can name in its URL. */
const MAX_SHARED_LEADS = 200;

/** The clients a campaigner is assigned to. */
export async function readAssignedClientIds(
  db: DbClient,
  campaignerId: string,
): Promise<Array<string>> {
  // tenant-scope: a campaigner row belongs to one tenant, so its links are that tenant's.
  const { data, error } = await db
    .from("client_team")
    .select("client_id")
    .eq("campaigner_id", campaignerId);
  if (error) {
    throw new Error(`member scope: client_team: ${error.message}`);
  }
  return data.map((row) => row.client_id);
}

/** Every client of these agencies. */
export async function readAgencyClientIds(
  db: DbClient,
  agencyIds: Array<string>,
): Promise<Array<string>> {
  // tenant-scope: the member's own agency ids; the tenant guard narrows the rows tools read.
  const { data, error } = await db
    .from("clients")
    .select("id")
    .in("agency_id", agencyIds);
  if (error) {
    throw new Error(`member scope: agency clients: ${error.message}`);
  }
  return data.map((row) => row.id);
}

/** Clients of the tenant in the agencies a salesperson sells for. */
export async function readSalesClientIds(
  db: DbClient,
  tenantId: string,
  salesPersonId: string,
): Promise<Array<string>> {
  // tenant-scope: the member's own salesperson id; the clients below are read by tenant.
  const agencies = await db
    .from("sales_person_agencies")
    .select("agency_id")
    .eq("sales_person_id", salesPersonId);
  if (agencies.error) {
    throw new Error(
      `member scope: sales_person_agencies: ${agencies.error.message}`,
    );
  }
  const { data, error } = await db
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .in(
      "agency_id",
      agencies.data.map((row) => row.agency_id),
    );
  if (error) {
    throw new Error(`member scope: sales clients: ${error.message}`);
  }
  return data.map((row) => row.id);
}

/** The tenant's clients tagged for SEO work. */
export async function readSeoClientIds(
  db: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .or('is_seo_client.eq.true,services.cs.["seo"]');
  if (error) {
    throw new Error(`member scope: SEO clients: ${error.message}`);
  }
  return data.map((row) => row.id);
}

/** Leads another salesperson owns and this one works on too. */
export async function readSharedLeadIds(
  db: DbClient,
  tenantId: string,
  salesPersonId: string,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("lead_sales_people")
    .select("lead_id, leads!inner(sales_person_id)")
    .eq("tenant_id", tenantId)
    .eq("sales_person_id", salesPersonId)
    .or(`sales_person_id.is.null,sales_person_id.neq.${salesPersonId}`, {
      referencedTable: "leads",
    })
    .limit(MAX_SHARED_LEADS);
  if (error) {
    throw new Error(`member scope: lead_sales_people: ${error.message}`);
  }
  if (data.length === MAX_SHARED_LEADS) {
    console.warn(
      `[member-scope] shared leads cut at ${MAX_SHARED_LEADS} for salesperson ${salesPersonId}`,
    );
  }
  return data.map((row) => row.lead_id);
}

/** Whether the member's campaigner row in this tenant carries the SEO role. */
export async function isSeoCampaigner(
  db: DbClient,
  member: { tenantId: string; campaignerId: string | null },
): Promise<boolean> {
  if (!member.campaignerId) {
    return false;
  }
  const { data, error } = await db
    .from("campaigners")
    .select("id")
    .eq("id", member.campaignerId)
    .eq("tenant_id", member.tenantId)
    .contains("role", ["SEO"])
    .maybeSingle();
  if (error) {
    throw new Error(`member scope: campaigners: ${error.message}`);
  }
  return data !== null;
}
