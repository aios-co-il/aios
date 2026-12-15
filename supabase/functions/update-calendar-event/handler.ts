import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { updateCalendarEvent } from "./google-event.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { userCalendarAccessToken } from "./user-token.ts";

/** Moves or renames an event on the signed-in user's own Google Calendar. */
export async function handleUpdateCalendarEvent(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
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

    // calendar_tokens is server-only; every query below filters by this user.
    const tokensClient = serviceClient();

    const { eventId, summary, description, start, end } = await req.json();

    if (!eventId || !start) {
      throw new Error(
        "Missing required fields: eventId and start are required",
      );
    }

    const accessToken = await userCalendarAccessToken(tokensClient, user.id);
    const eventData = await updateCalendarEvent(accessToken, {
      eventId,
      summary,
      description,
      start,
      end,
    });

    return json({
      success: true,
      eventId: eventData.id,
      htmlLink: eventData.htmlLink,
    });
  } catch (error) {
    console.error("Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return json({ error: errorMessage }, 500);
  }
}
