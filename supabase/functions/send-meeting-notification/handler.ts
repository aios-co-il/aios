// Tells a lead or client about a scheduled meeting through the tenant's
// ManyChat: the meeting's custom fields, then the meeting flow.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  meetingFieldUpdates,
  setMeetingFields,
  triggerMeetingFlow,
} from "./manychat-flow.ts";
import { loadIntegration, subscriberIdOf } from "./subscriber.ts";

/** The signed-in user's request to notify one lead or client. */
export async function handleMeetingNotification(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      },
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error("User authentication failed:", userError);
      return json({ error: "Unauthorized" }, 401);
    }

    const { tenantId, leadId, clientId, ...meeting } = await req.json();

    if (!tenantId || (!leadId && !clientId)) {
      return json(
        {
          error: "Missing required fields: tenantId and (leadId or clientId)",
        },
        400,
      );
    }

    const admin = serviceClient();
    const refusal = await refuseUnlessTenantMember(
      admin,
      tenantId,
      user.id,
      corsHeaders,
    );
    if (refusal) {
      return refusal;
    }

    let integration;
    try {
      integration = await loadIntegration(admin, tenantId);
    } catch (integrationError) {
      console.error("Error fetching integration:", integrationError);
      return json({ error: "Failed to fetch integration" }, 500);
    }

    if (!integration || !integration.is_active || !integration.api_key) {
      return json({
        error: "ManyChat integration not configured",
        skipped: true,
      });
    }

    const subscriberId = await subscriberIdOf(supabase, leadId, clientId);
    if (!subscriberId) {
      return json({ error: "No ManyChat subscriber ID found", skipped: true });
    }

    const settings = (integration.settings as Record<string, any>) || {};
    const triggerName = settings.meeting_trigger_name || "meeting_scheduled";
    // Custom field IDs - these need to be configured in ManyChat settings
    const fieldUpdates = meetingFieldUpdates(
      settings.meeting_custom_fields || {},
      meeting,
    );

    await setMeetingFields(integration.api_key, subscriberId, fieldUpdates);
    const failure = await triggerMeetingFlow(
      integration.api_key,
      subscriberId,
      triggerName,
    );
    if (failure !== null) {
      return json({
        error: "Failed to trigger automation",
        details: failure,
        fieldsUpdated: fieldUpdates.length,
      });
    }

    return json({
      success: true,
      message: "Meeting notification sent",
      fieldsUpdated: fieldUpdates.length,
      automationTriggered: triggerName,
    });
  } catch (error) {
    console.error("Error in send-meeting-notification:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return json({ error: errorMessage }, 500);
  }
}
