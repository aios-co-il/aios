import type { TableCall } from "./call.ts";
import { syncClientCardAfterTableChange } from "./card-sync.ts";
import { forbidden, jsonResponse } from "./http.ts";
import {
  getCampaignerScope,
  getSeoClientIds,
  isClientInCampaignerScope,
} from "./scope.ts";

/**
 * POST: creates a table under the owning tenant of its agency (derived from
 * the client when missing), else the caller's tenant. When RLS refuses the
 * insert (crm_tables has no INSERT policy for campaigners), a campaigner or
 * SEO user may still create one for a client or agency in their scope.
 */
export async function createTable(call: TableCall): Promise<Response> {
  const { req, supabase, userId } = call;
  const body = await req.json();
  const { name, slug, description, icon, category } = body;
  let agency_id = body.agency_id ?? body.agencyId ?? null;
  const client_id = body.client_id ?? body.clientId ?? null;

  if (!agency_id && client_id) {
    const { data: clientRow } = await supabase
      .from("clients")
      .select("agency_id")
      .eq("id", client_id)
      .maybeSingle();
    agency_id = clientRow?.agency_id ?? null;
  }

  if (!name || !slug) {
    return jsonResponse({ error: "Name and slug are required" }, 400);
  }

  const tenantId = await resolveCreateTenant(call, agency_id);
  if (!tenantId) {
    return jsonResponse(
      {
        error:
          "User tenant not found. Please ensure you are assigned to a tenant.",
      },
      400,
    );
  }

  const insertPayload = {
    tenant_id: tenantId,
    name,
    slug,
    description,
    icon,
    category,
    integration_type: body.integration_type || null,
    integration_settings: body.integration_settings || {},
    agency_id: agency_id || null,
    client_id: client_id || null,
    created_by: userId,
  };

  const { data: table, error } = await supabase
    .from("crm_tables")
    .insert(insertPayload)
    .select()
    .single();

  if (!error) {
    await syncClientCardAfterTableChange(call.clients.adminClient, table);
    return jsonResponse(table);
  }
  return await createInScope(call, insertPayload, error);
}

/**
 * The tenant that owns the agency, so a cross-tenant user's table lives
 * there; else the caller's own tenant. Null when the caller has none.
 */
async function resolveCreateTenant(
  { supabase, userId }: TableCall,
  agencyId: string | null,
): Promise<string | null> {
  if (agencyId) {
    const { data: agencyRow } = await supabase
      .from("agencies")
      .select("tenant_id")
      .eq("id", agencyId)
      .maybeSingle();
    if (agencyRow?.tenant_id) {
      return agencyRow.tenant_id;
    }
  }
  const { data: fallbackTenantId, error: tenantError } = await supabase.rpc(
    "get_user_tenant_id",
    { _user_id: userId },
  );
  if (tenantError || !fallbackTenantId) {
    console.error("Tenant lookup error:", tenantError);
    return null;
  }
  return fallbackTenantId;
}

/** The RLS fallback: insert with the service role when the caller's scope covers the table. */
async function createInScope(
  call: TableCall,
  insertPayload: { agency_id: string | null; client_id: string | null },
  rlsError: unknown,
): Promise<Response> {
  const admin = call.clients.adminClient();
  const scope = await getCampaignerScope(admin, call.userId);
  const seoClientIds = scope ? null : await getSeoClientIds(admin, call.userId);
  if (!scope && !seoClientIds) {
    throw rlsError;
  }

  const { client_id, agency_id } = insertPayload;
  const inScope = scope
    ? (client_id &&
        (await isClientInCampaignerScope(admin, client_id, scope))) ||
      (agency_id && scope.agencyIds.has(agency_id))
    : (client_id && seoClientIds?.has(client_id)) || false;
  if (!inScope) {
    return forbidden(
      "אין לך הרשאה ליצור טבלה שאינה משויכת ללקוח או לסוכנות שלך",
    );
  }

  const { data: campaignerTable, error: campaignerInsertError } = await admin
    .from("crm_tables")
    .insert(insertPayload)
    .select()
    .single();
  if (campaignerInsertError) {
    throw campaignerInsertError;
  }

  await syncClientCardAfterTableChange(
    call.clients.adminClient,
    campaignerTable,
  );
  return jsonResponse(campaignerTable);
}
