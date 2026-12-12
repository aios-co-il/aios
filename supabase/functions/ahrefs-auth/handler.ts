import { connectAhrefs } from "./actions/connect.ts";
import { fetchKeywords } from "./actions/keywords.ts";
import { ahrefsStatus, disconnectAhrefs } from "./actions/status.ts";
import { resolveCaller } from "./caller.ts";
import { corsHeaders, json } from "./responses.ts";

/**
 * ahrefs-auth: ?action=test|connect|status|disconnect|fetch-keywords for the
 * signed-in user's Ahrefs integration in their active tenant.
 */
export async function handleAhrefsAuth(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const apiKey = Deno.env.get("AHREFS_API_KEY");
    if (!apiKey) {
      return json({ error: "Ahrefs API key not configured" }, 400);
    }
    const caller = await resolveCaller(req);
    if (caller instanceof Response) {
      return caller;
    }
    const action = new URL(req.url).searchParams.get("action");
    if (action === "test" || action === "connect") {
      return await connectAhrefs(caller, apiKey);
    }
    if (action === "status") {
      return await ahrefsStatus(caller);
    }
    if (action === "disconnect") {
      return await disconnectAhrefs(caller);
    }
    if (action === "fetch-keywords") {
      return await fetchKeywords(req, apiKey);
    }
    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("Error in ahrefs-auth:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
