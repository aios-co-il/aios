import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { isServiceCaller } from "./caller-gate.ts";
import { corsHeaders, json } from "./respond.ts";
import { resolveSubscriber } from "./resolve-subscriber.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // verify_jwt is false and no app or trigger calls this function, so only
  // the project's own service keys may run it: it acts with the lead's
  // tenant ManyChat key.
  if (!isServiceCaller(req)) {
    return json({ error: "Unauthorized" }, 401);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { lead_id } = await req.json();

    if (!lead_id) {
      console.error("Missing lead_id parameter");
      return json({ error: "Missing lead_id parameter" }, 400);
    }

    // Fetch the lead
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("id, phone, company_name, contact_name, email, tenant_id")
      .eq("id", lead_id)
      .single();

    if (leadError || !lead) {
      console.error("Lead not found:", leadError);
      return json({ error: "Lead not found", details: leadError }, 404);
    }

    // Check if lead has a phone number
    if (!lead.phone) {
      return json({ message: "Lead has no phone number", synced: false });
    }

    // Fetch ManyChat integration settings
    const { data: integration, error: integrationError } = await supabase
      .from("tenant_integrations")
      .select("api_key, is_active, settings")
      .eq("tenant_id", lead.tenant_id)
      .eq("integration_type", "manychat")
      .single();

    if (integrationError || !integration) {
      return json({
        message: "ManyChat integration not configured",
        synced: false,
      });
    }

    if (!integration.is_active) {
      return json({
        message: "ManyChat integration is not active",
        synced: false,
      });
    }

    const apiKey = integration.api_key;
    const settings = integration.settings as {
      defaultTagId?: number;
      phone_number_field_id?: number;
    } | null;
    const defaultTagId = settings?.defaultTagId || 79380109;

    const { subscriberId, wasExisting } = await resolveSubscriber(
      apiKey,
      supabase,
      lead,
      defaultTagId,
    );

    // STEP 6: Update lead with subscriber ID
    if (subscriberId) {
      const { error: updateError } = await supabase
        .from("leads")
        .update({ manychat_subscriber_id: subscriberId })
        .eq("id", lead.id);

      if (updateError) {
        console.error("Error updating lead:", updateError);
        return json(
          {
            error: "Error updating lead",
            details: updateError,
          },
          500,
        );
      }

      return json({
        message: "Lead synced successfully",
        synced: true,
        lead_id: lead.id,
        subscriber_id: subscriberId,
        was_existing: wasExisting,
      });
    } else {
      // Mark as EXISTING_WA_SUBSCRIBER to indicate the ManyChat limitation
      // This is more specific than NEEDS_MANUAL_LINK
      await supabase
        .from("leads")
        .update({ manychat_subscriber_id: "EXISTING_WA_SUBSCRIBER" })
        .eq("id", lead.id);

      return json({
        message:
          "המנוי קיים ב-ManyChat אך נוצר דרך וואטסאפ ללא שדה טלפון. יש ליצור Flow ב-ManyChat שמעתיק את whatsapp_phone לשדה phone_number",
        synced: false,
        status: "EXISTING_WA_SUBSCRIBER",
        solution:
          'Create a Flow in ManyChat: Trigger "New Subscriber" -> Action "Set Custom Field phone_number = {{whatsapp_phone}}"',
      });
    }
  } catch (error) {
    console.error("Auto-sync error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return json({ error: "Internal server error", details: errorMessage }, 500);
  }
});
