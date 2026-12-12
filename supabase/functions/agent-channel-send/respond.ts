import { corsHeaders } from "../_shared/cors.ts";

/** A JSON response; a 4xx is logged, since callers often show nothing for it. */
export function json(status: number, body: unknown): Response {
  if (status >= 400 && status < 500) {
    console.warn(`[agent-channel-send] ${status}:`, JSON.stringify(body));
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
