// Lists the events of the caller's Google calendars, or of a user who shared
// their calendar with the caller (view permission).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { assertCalendarAccess } from "./calendar-access.ts";
import { loadCalendarEvents } from "./google-events.ts";
import { ownerAccessToken } from "./owner-token.ts";

/** The function's request handler; every failure answers 500 with its message. */
export async function handleCalendarEvents(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await calendarEventsFor(req);
  } catch (error) {
    console.error("Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return json({ error: errorMessage }, 500);
  }
}

/** Checks the caller and their access, then reads the owner's calendars. */
async function calendarEventsFor(req: Request): Promise<Response> {
  const supabaseClient = createClient(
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
  } = await supabaseClient.auth.getUser();
  if (userError || !user) {
    throw new Error("Unauthorized");
  }

  const { timeMin, timeMax, target_user_id } = await req.json();
  const calendarOwnerId = target_user_id || user.id;
  await assertCalendarAccess(supabaseClient, user.id, target_user_id);

  const serviceClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const token = await ownerAccessToken(serviceClient, calendarOwnerId, user.id);
  if ("reconnect" in token) {
    return token.reconnect;
  }
  return json(await loadCalendarEvents(token.accessToken, timeMin, timeMax));
}
