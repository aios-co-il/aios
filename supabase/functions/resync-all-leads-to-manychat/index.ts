import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { formatPhoneForManyChat, getPhoneLookupCandidates } from "./phone.ts";
import {
  findSubscriberByCustomField,
  findSubscriberByEmail,
  findSubscriberByPhone,
  getPhoneNumberFieldId,
  safeJson,
  setCustomField,
} from "./manychat-api.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  let leadId: string | null = null;
  let leadName = "Unknown";
  let errorMessage: string | null = null;
  let wasSkipped = false;
  let subscriberId: string | null = null;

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

    const {
      tenantId,
      tagId = 79380109,
      resetFirst = false,
      delayMs = 10000,
    } = await req.json();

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

    // If resetFirst is true, reset all IDs for this tenant first
    if (resetFirst) {
      const { error: resetError } = await supabase
        .from("leads")
        .update({ manychat_subscriber_id: null })
        .eq("tenant_id", tenantId);

      if (resetError) {
        console.error("Reset error:", resetError);
      }
    }

    // Get ManyChat integration
    const { data: integration, error: integrationError } = await supabase
      .from("tenant_integrations")
      .select("api_key, is_active, settings")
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
    const phoneFieldId = await getPhoneNumberFieldId(
      apiKey,
      supabase,
      tenantId,
    );

    // Fetch ONE lead without manychat_subscriber_id
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("id, contact_name, phone, email, company_name")
      .eq("tenant_id", tenantId)
      .is("manychat_subscriber_id", null)
      .not("phone", "is", null)
      .limit(1);

    if (leadsError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch leads", details: leadsError }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!leads || leads.length === 0) {
      const { count: remainingCount } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .is("manychat_subscriber_id", null)
        .not("phone", "is", null);

      const { count: conflictCount } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("manychat_subscriber_id", "SYNC_CONFLICT");

      return new Response(
        JSON.stringify({
          success: true,
          message: "No leads to sync",
          processed: 0,
          failed: 0,
          remaining: remainingCount || 0,
          conflicts: conflictCount || 0,
          results: [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const lead = leads[0];
    leadId = lead.id;
    const formattedPhone = formatPhoneForManyChat(lead.phone);
    const phoneCandidates = getPhoneLookupCandidates(lead.phone);
    leadName = lead.contact_name || lead.company_name || "Unknown";

    // Step 1: Try to find existing subscriber (sequential to avoid rate limits)
    // 1a. By phone system field
    subscriberId = await findSubscriberByPhone(apiKey, phoneCandidates);

    // 1b. By email system field
    if (!subscriberId) {
      subscriberId = await findSubscriberByEmail(apiKey, lead.email);
    }

    // 1c. By custom field phone_number (with field_id)
    if (!subscriberId && phoneFieldId) {
      subscriberId = await findSubscriberByCustomField(
        apiKey,
        phoneFieldId,
        phoneCandidates,
      );
    }

    // Step 2: Create if not found
    if (!subscriberId) {
      const nameParts = (lead.contact_name || "").split(" ");
      const firstName = nameParts[0] || lead.company_name || "Lead";
      const lastName = nameParts.slice(1).join(" ") || "";

      const createRes = await fetch(
        "https://api.manychat.com/fb/subscriber/createSubscriber",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            first_name: firstName,
            last_name: lastName,
            phone: `+${formattedPhone}`,
            whatsapp_phone: `+${formattedPhone}`,
            email: lead.email || undefined,
            has_opt_in_sms: true,
            has_opt_in_email: !!lead.email,
            consent_phrase: "אני מאשר קבלת הודעות",
          }),
        },
      );

      const createData = await safeJson(createRes);

      if (createData.status === "success" && createData.data?.id) {
        subscriberId = createData.data.id;
      } else if (
        JSON.stringify(createData).toLowerCase().includes("already exists")
      ) {
        // Retry lookups
        subscriberId = await findSubscriberByPhone(apiKey, phoneCandidates);
        if (!subscriberId) {
          subscriberId = await findSubscriberByEmail(apiKey, lead.email);
        }
        if (!subscriberId && phoneFieldId) {
          subscriberId = await findSubscriberByCustomField(
            apiKey,
            phoneFieldId,
            phoneCandidates,
          );
        }
      }

      if (!subscriberId) {
        wasSkipped = true;
        errorMessage = `Could not create/find subscriber: ${JSON.stringify(createData)}`;

        await supabase
          .from("leads")
          .update({ manychat_subscriber_id: "SYNC_CONFLICT" })
          .eq("id", lead.id);
      }
    }

    // Step 3: Set custom field phone_number for future lookups
    if (subscriberId && !wasSkipped && phoneFieldId) {
      await setCustomField(
        apiKey,
        subscriberId,
        phoneFieldId,
        `+${formattedPhone}`,
      );
    }

    // Step 4: Add tag
    if (subscriberId && !wasSkipped) {
      const tagRes = await fetch(
        "https://api.manychat.com/fb/subscriber/addTag",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            subscriber_id: subscriberId,
            tag_id: tagId,
          }),
        },
      );

      const tagData = await safeJson(tagRes);

      // Step 5: Update lead in database
      await supabase
        .from("leads")
        .update({ manychat_subscriber_id: subscriberId })
        .eq("id", lead.id);
    }

    // Count remaining
    const { count: remainingCount } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .is("manychat_subscriber_id", null)
      .not("phone", "is", null);

    const { count: conflictCount } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("manychat_subscriber_id", "SYNC_CONFLICT");

    // Throttle
    if ((remainingCount || 0) > 0 && delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: 1,
        failed: wasSkipped ? 1 : 0,
        remaining: remainingCount || 0,
        conflicts: conflictCount || 0,
        results: [
          {
            leadId: lead.id,
            leadName,
            success: !wasSkipped,
            subscriberId: wasSkipped ? null : subscriberId,
            skipped: wasSkipped,
            error: errorMessage,
          },
        ],
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Resync error:", error);
    errorMessage = error instanceof Error ? error.message : "Unknown error";

    await new Promise((r) => setTimeout(r, 3000));

    return new Response(
      JSON.stringify({
        success: true,
        processed: 1,
        failed: 1,
        remaining: -1,
        conflicts: 0,
        results: [
          {
            leadId,
            leadName,
            success: false,
            skipped: true,
            error: errorMessage,
          },
        ],
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
