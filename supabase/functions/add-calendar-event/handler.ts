import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertCanBook } from "./calendar-access.ts";
import { insertCalendarEvent } from "./google-event.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { calendarOwnerAccessToken } from "./owner-token.ts";

/** Adds an event to the signed-in user's Google Calendar, or to one they may book on. */
export async function handleAddCalendarEvent(req: Request): Promise<Response> {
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

    const { summary, description, start, end, attendees, target_user_id } =
      await req.json();

    // Determine which user's calendar to add event to
    const calendarOwnerId = target_user_id || user.id;

    if (!summary || !start) {
      throw new Error(
        "Missing required fields: summary and start are required",
      );
    }

    await assertCanBook(supabaseClient, user.id, target_user_id);

    // Get calendar owner's tokens (using service role for cross-user access)
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const accessToken = await calendarOwnerAccessToken(
      serviceClient,
      calendarOwnerId,
    );

    const eventData = await insertCalendarEvent(accessToken, {
      summary,
      description,
      start,
      end,
      attendees,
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
