import { corsHeaders } from "../_shared/cors.ts";

/** JSON response for the parliament endpoint. */
export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
