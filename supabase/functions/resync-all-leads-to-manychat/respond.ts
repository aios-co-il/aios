/** The CORS headers and the JSON answer shape of resync-all-leads-to-manychat. */

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with the CORS headers; 200 unless a status is given. */
export function respond(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    ...(status ? { status } : {}),
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
