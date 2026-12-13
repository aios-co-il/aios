// CORS headers and JSON responses of import-broadcast-list-sheet. Its headers
// carry the JSON content type on every answer, preflight included.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

/** A JSON response with the CORS headers. */
export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
