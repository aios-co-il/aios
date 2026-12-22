// Starts (or renews) a Google Calendar push notifications channel for a user.
// Stores channel id, resource id, and expiration on calendar_tokens.
//
// Auth:
//  - Service role: can pass { user_id } to renew on behalf of any user (used by cron).
//  - Authenticated user: starts/renews a watch on their own calendar (no body needed).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { startWatch } from "./watch.ts";

/** The function's request handler. */
export async function handleCalendarWatch(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const serviceClient = createClient(supabaseUrl, serviceKey);

    let body: { user_id?: string } = {};
    try {
      body = await req.json();
    } catch {
      /* ignore */
    }

    let userId: string | null = body?.user_id || null;
    if (!userId) {
      const authHeader = req.headers.get("Authorization") || "";
      const anonClient = createClient(
        supabaseUrl,
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
        { global: { headers: { Authorization: authHeader } } },
      );
      const {
        data: { user },
      } = await anonClient.auth.getUser();
      if (!user) {
        return json({ error: "Unauthorized" }, 401);
      }
      userId = user.id;
    } else {
      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.includes(serviceKey)) {
        return json({ error: "Forbidden" }, 403);
      }
    }

    const result = await startWatch(serviceClient, userId!);

    // After (re)starting the watch, kick a sync so we get a fresh syncToken right away.
    if (result.ok) {
      fetch(`${supabaseUrl}/functions/v1/google-calendar-sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({ user_id: userId }),
      }).catch((e) => console.error("post-watch sync trigger failed", e));
    }

    return json(result);
  } catch (error) {
    console.error("google-calendar-watch error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
