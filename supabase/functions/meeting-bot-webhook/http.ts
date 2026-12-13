// The webhook's CORS headers (Recall signs with the svix-* and webhook-*
// headers, so they are allowed too) and its JSON response.

/** CORS headers for Recall's deliveries and the browser preflight. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, svix-id, svix-timestamp, svix-signature, webhook-id, webhook-timestamp, webhook-signature",
};

/** A JSON response with the webhook's CORS headers. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
