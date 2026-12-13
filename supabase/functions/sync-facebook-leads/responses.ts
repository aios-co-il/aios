import { corsHeaders } from "./cors.ts";

/** A JSON response with the function's CORS headers. */
export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
