// CORS headers and JSON responses of sync-maskyoo-cdr. Its refusals (401, 400,
// 422) go out without a JSON content type, its other answers with one.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON body with the CORS headers only. */
export function refusal(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

/** A JSON response with the CORS headers and a JSON content type. */
export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
