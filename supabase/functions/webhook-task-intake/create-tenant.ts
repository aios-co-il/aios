import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { json } from "./respond.ts";
import type { TaskPayload } from "./task-payload.ts";

/** The tenant a new task belongs to: tenant_id, else tenant_slug; else a 400. */
export async function resolveCreateTenant(
  supabase: SupabaseClient,
  payload: TaskPayload,
): Promise<string | Response> {
  let tenantId: string | null = payload.tenant_id || null;

  if (!tenantId && payload.tenant_slug) {
    const { data: tenantData, error: tenantError } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", payload.tenant_slug)
      .single();

    if (tenantError || !tenantData) {
      console.error("❌ Tenant not found for slug:", payload.tenant_slug);
      return json(
        {
          success: false,
          error: `Tenant not found for slug: ${payload.tenant_slug}`,
        },
        400,
      );
    }
    tenantId = tenantData.id;
  }

  if (!tenantId) {
    return json(
      {
        success: false,
        error:
          "Missing tenant identification. Please provide tenant_slug or tenant_id in the payload.",
      },
      400,
    );
  }
  return tenantId;
}
