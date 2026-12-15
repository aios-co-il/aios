import { corsHeaders } from "../_shared/cors.ts";

/** JSON response with the function's CORS headers. */
export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
