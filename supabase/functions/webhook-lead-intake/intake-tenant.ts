import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolveTenantHomeAgencyId } from "../_shared/resolve-tenant-agency.ts";
import type { LeadPayload } from "./lead-payload.ts";
import { json } from "./respond.ts";

export type IntakeTenant = {
  tenantId: string | null;
  agencyId: string | null | undefined;
};

/**
 * The tenant and agency a lead belongs to: body fields win over the query
 * string; an agency names its tenant, a tenant gets its home agency.
 * Answers 400 when nothing identifies the tenant.
 */
export async function resolveIntakeTenant(
  supabase: SupabaseClient,
  payload: LeadPayload,
  url: URL,
): Promise<IntakeTenant | Response> {
  const queryTenantSlug = url.searchParams.get("tenant_slug");
  const queryTenantId = url.searchParams.get("tenant_id");
  const queryAgencyId = url.searchParams.get("agency_id");

  let agencyId: string | null | undefined =
    payload.agency_id || queryAgencyId || undefined;
  let tenantId: string | null = payload.tenant_id || queryTenantId || null;
  const effectiveTenantSlug = payload.tenant_slug || queryTenantSlug || null;

  // Resolve tenant from tenant_slug if provided
  if (!tenantId && effectiveTenantSlug) {
    const { data: tenantData, error: tenantError } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", effectiveTenantSlug)
      .single();

    if (tenantError || !tenantData) {
      console.error("❌ Tenant not found for slug:", effectiveTenantSlug);
      return json(
        {
          success: false,
          error: `Tenant not found for slug: ${effectiveTenantSlug}`,
        },
        400,
      );
    }
    tenantId = tenantData.id;
  }

  // If agency_id is provided, use it and get tenant_id from it
  if (agencyId) {
    const { data: agency, error: agencyError } = await supabase
      .from("agencies")
      .select("tenant_id")
      .eq("id", agencyId)
      .single();

    if (agencyError) {
      console.error("❌ Error querying agency:", agencyError);
      return json(
        {
          success: false,
          error: "Agency not found",
          details: agencyError.message,
        },
        400,
      );
    }

    tenantId = agency.tenant_id;
  }
  // If no agency_id but we have tenant_id, find the default or first agency
  else if (tenantId) {
    agencyId = await resolveTenantHomeAgencyId(supabase, tenantId);
    if (!agencyId) {
      console.warn(
        "⚠️ No owned or shared agency found for tenant; creating lead without agency_id",
      );
    }
  } else {
    // No tenant identification provided
    console.error("❌ No tenant_slug, tenant_id, or agency_id provided");
    return json(
      {
        success: false,
        error:
          "Missing tenant identification. Please provide tenant_slug, tenant_id, or agency_id in the payload.",
      },
      400,
    );
  }

  return { tenantId, agencyId };
}
