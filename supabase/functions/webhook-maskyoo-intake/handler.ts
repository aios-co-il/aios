/**
 * Maskyoo call webhook: the tenant named in the URL gets a lead for the
 * caller, or its existing lead is noted and reopened.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolveTenantHomeAgencyId } from "../_shared/resolve-tenant-agency.ts";
import {
  readCallFields,
  readTenantId,
  skipAnsweredCall,
} from "./call-fields.ts";
import { createLead } from "./new-lead.ts";
import { readParams } from "./params.ts";
import { corsHeaders, respond } from "./respond.ts";
import { findReturningLead, updateReturningLead } from "./returning-lead.ts";

/** Answers one Maskyoo call. */
export async function handleMaskyooCall(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const allParams = await readParams(req);

    const tenantId = readTenantId(allParams);
    if (!tenantId) {
      console.error("❌ Missing tenant_id parameter");
      return respond(400, {
        success: false,
        error:
          "Missing tenant_id parameter. Add ?tenant_id=YOUR_TENANT_ID to the URL.",
      });
    }
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("id, name")
      .eq("id", tenantId)
      .single();
    if (tenantError || !tenant) {
      console.error("❌ Tenant not found:", tenantId);
      return respond(404, { success: false, error: "Tenant not found" });
    }

    const call = readCallFields(allParams);
    if (!call.phone) {
      console.error("❌ No phone number found in parameters");
      return respond(400, {
        success: false,
        error: "No phone number found. Expected parameter: caller or phone",
      });
    }
    if (skipAnsweredCall(allParams, call.callStatus)) {
      return respond(200, {
        success: true,
        message: "Call was answered - skipped per filter settings",
        skipped: true,
      });
    }

    // Agency is optional — tenant association is enough to create the lead.
    const agencyId = await resolveTenantHomeAgencyId(supabase, tenantId);
    const existingLead = await findReturningLead(
      supabase,
      tenantId,
      call.phone,
    );
    if (existingLead) {
      return await updateReturningLead(supabase, tenantId, existingLead, call);
    }
    return await createLead(supabase, tenantId, agencyId, call);
  } catch (error: unknown) {
    console.error("❌ Unexpected error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return respond(500, {
      success: false,
      error: "Internal server error",
      details: errorMessage,
    });
  }
}
