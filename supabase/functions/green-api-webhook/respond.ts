// Every green-api-webhook reply is JSON with open CORS headers.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON reply with the CORS headers; 200 unless `status` says otherwise. */
export function jsonResponse(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    ...(status ? { status } : {}),
  });
}
