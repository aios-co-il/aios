/**
 * Calendar actions through Unified.to for a signed-in member of the tenant
 * (or a super admin): list, create, update and delete events on the
 * tenant's unified_calendar connection, or on a named connection the tenant
 * holds.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { resolveConnectionId, unifiedCalendar } from "./connection.ts";
import { listEvents } from "./list-events.ts";
import { corsHeaders, respond } from "./respond.ts";
import { createEvent, deleteEvent, updateEvent } from "./write-events.ts";

/** Answers one calendar request. */
export async function handleCalendarProxy(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return respond({ error: "Missing authorization" }, 401);
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return respond({ error: "Unauthorized" }, 401);
    }

    const unifiedApiKey = Deno.env.get("UNIFIED_API_KEY");
    if (!unifiedApiKey) {
      return respond({ error: "UNIFIED_API_KEY not configured" }, 500);
    }

    const body = await req.json();
    const { action, tenant_id, connection_id: explicit_connection_id } = body;

    if (!tenant_id) {
      return respond({ error: "tenant_id is required" }, 400);
    }
    const refused = await refuseUnlessTenantMember(
      supabase,
      tenant_id,
      user.id,
      corsHeaders,
    );
    if (refused) {
      return refused;
    }

    // Find the unified calendar connection for this tenant
    const connectionId = await resolveConnectionId(
      supabase,
      tenant_id,
      explicit_connection_id,
    );
    if (connectionId === null) {
      console.warn(
        "unified-calendar-proxy refused: connection of another tenant",
      );
      return respond({ error: "Forbidden" }, 403);
    }
    if (!connectionId) {
      return respond(
        {
          error: "Calendar not connected",
          needsSetup: true,
          message:
            "אין חיבור יומן דרך Unified.to. יש להגדיר חיבור בהגדרות אינטגרציות.",
        },
        404,
      );
    }

    const api = unifiedCalendar(connectionId, unifiedApiKey);
    switch (action) {
      case "list_events":
        return await listEvents(api, body);
      case "create_event":
        return await createEvent(api, body);
      case "update_event":
        return await updateEvent(api, body);
      case "delete_event":
        return await deleteEvent(api, body);
      case "check_connection":
        // Simply check if we have a valid connection
        return respond({ connected: true, connection_id: connectionId });
      default:
        return respond({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (error) {
    console.error("unified-calendar-proxy error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return respond({ error: errorMessage }, 500);
  }
}
