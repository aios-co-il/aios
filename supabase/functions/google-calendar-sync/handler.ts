/** google-calendar-sync: answers one request to sync a user's calendar. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolveUserId } from "./caller.ts";
import { performSync } from "./perform-sync.ts";
import { corsHeaders, respond } from "./respond.ts";

/** The request body's user_id, if it is JSON and has one. */
async function bodyUserId(req: Request): Promise<string | null> {
  let body: { user_id?: string } | null = {};
  try {
    body = await req.json();
  } catch {
    /* ignore */
  }
  return body?.user_id || null;
}

/** Syncs the caller's calendar, or the body's user's for the service role. */
export async function handleCalendarSync(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const serviceClient = createClient(supabaseUrl, serviceKey);
    const caller = await resolveUserId(
      req,
      await bodyUserId(req),
      supabaseUrl,
      serviceKey,
    );
    if (caller instanceof Response) {
      return caller;
    }
    return respond(await performSync(serviceClient, caller.userId));
  } catch (error) {
    console.error("google-calendar-sync error:", error);
    return respond(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
