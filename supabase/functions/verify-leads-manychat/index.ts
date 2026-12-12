import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { getPhoneCandidates } from "./phone.ts";
import {
  findByCustomField,
  getPhoneFieldId,
  type LeadResult,
} from "./manychat-api.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};
// Get phone_number custom field ID
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const userClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: { headers: { Authorization: authHeader } },
      },
    );
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { tenantId, limit = 50, autoFix = true } = await req.json();

    if (!tenantId) {
      return new Response(JSON.stringify({ error: "Missing tenantId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const refused = await refuseUnlessTenantMember(
      supabase,
      tenantId,
      user.id,
      corsHeaders,
    );
    if (refused) {
      return refused;
    }

    // Get ManyChat integration
    const { data: integration, error: integrationError } = await supabase
      .from("tenant_integrations")
      .select("api_key, is_active")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "manychat")
      .single();

    if (integrationError || !integration) {
      return new Response(
        JSON.stringify({ error: "ManyChat integration not found" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!integration.is_active) {
      return new Response(
        JSON.stringify({ error: "ManyChat integration is not active" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const apiKey = integration.api_key;

    // Get phone_number field ID
    const phoneFieldId = await getPhoneFieldId(apiKey, supabase, tenantId);
    if (!phoneFieldId) {
      return new Response(
        JSON.stringify({
          error:
            "Custom field phone_number not found in ManyChat. Please create it.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Fetch leads
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("id, contact_name, company_name, phone, manychat_subscriber_id")
      .eq("tenant_id", tenantId)
      .not("phone", "is", null)
      .limit(limit);

    if (leadsError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch leads", details: leadsError }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const results: Array<LeadResult> = [];
    let okCount = 0;
    let mismatchCount = 0;
    let notFoundCount = 0;
    let deletedCount = 0;
    let fixedCount = 0;

    for (const lead of leads || []) {
      const leadName = lead.contact_name || lead.company_name || "Unknown";
      const savedId = lead.manychat_subscriber_id;

      if (!lead.phone) {
        results.push({
          lead_id: lead.id,
          lead_name: leadName,
          phone: "",
          saved_id: savedId,
          found_id: null,
          found_status: null,
          match: "no_phone",
          action: "none",
          details: "Lead has no phone number",
        });
        continue;
      }

      const phoneCandidates = getPhoneCandidates(lead.phone);

      // Rate limiting: wait 500ms between API calls
      await new Promise((r) => setTimeout(r, 500));

      // Find subscriber by phone_number custom field
      const found = await findByCustomField(
        apiKey,
        phoneFieldId,
        phoneCandidates,
      );

      if (!found) {
        notFoundCount++;
        results.push({
          lead_id: lead.id,
          lead_name: leadName,
          phone: lead.phone,
          saved_id: savedId,
          found_id: null,
          found_status: null,
          match: "not_found",
          action: "none",
          details: `No subscriber found in ManyChat for phone ${lead.phone}`,
        });
        continue;
      }

      if (found.status === "deleted") {
        deletedCount++;
        console.error(
          `❌ DELETED SUBSCRIBER: Lead ${lead.id} (${leadName}) has saved_id=${savedId} but found subscriber ${found.id} is DELETED`,
        );
        results.push({
          lead_id: lead.id,
          lead_name: leadName,
          phone: lead.phone,
          saved_id: savedId,
          found_id: found.id,
          found_status: "deleted",
          match: "deleted",
          action: "none",
          details: `Subscriber ${found.id} exists but is DELETED in ManyChat`,
        });
        continue;
      }

      // Compare IDs
      if (savedId === found.id) {
        okCount++;
        results.push({
          lead_id: lead.id,
          lead_name: leadName,
          phone: lead.phone,
          saved_id: savedId,
          found_id: found.id,
          found_status: found.status,
          match: "ok",
          action: "none",
          details: "IDs match",
        });
      } else {
        mismatchCount++;
        console.error(
          `🔄 MISMATCH DETECTED: Lead ${lead.id} (${leadName}) has saved_id=${savedId} but ManyChat lookup found ${found.id}`,
        );

        let action: "fixed" | "error" = "error";
        let details = `Saved ID ${savedId} does not match found ID ${found.id}`;

        if (autoFix) {
          const { error: updateError } = await supabase
            .from("leads")
            .update({ manychat_subscriber_id: found.id })
            .eq("id", lead.id);

          if (updateError) {
            console.error(`❌ Failed to fix lead ${lead.id}:`, updateError);
            details += ` | Failed to fix: ${updateError.message}`;
          } else {
            fixedCount++;
            action = "fixed";
            details += ` | FIXED: Updated to ${found.id}`;
          }
        }

        results.push({
          lead_id: lead.id,
          lead_name: leadName,
          phone: lead.phone,
          saved_id: savedId,
          found_id: found.id,
          found_status: found.status,
          match: "mismatch",
          action: action,
          details: details,
        });
      }
    }

    const summary = {
      total_checked: leads?.length || 0,
      ok: okCount,
      mismatch: mismatchCount,
      not_found: notFoundCount,
      deleted: deletedCount,
      fixed: fixedCount,
    };

    return new Response(
      JSON.stringify({
        success: true,
        summary,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("💥 Unexpected error:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
