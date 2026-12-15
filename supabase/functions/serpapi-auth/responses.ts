import { corsHeaders } from "./cors.ts";

/** A JSON response with the function's CORS headers (200 unless a status is given). */
export function json(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    ...(status === undefined ? {} : { status }),
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
