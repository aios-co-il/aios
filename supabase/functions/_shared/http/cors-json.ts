/**
 * CORS headers without a methods list, and a JSON response that carries
 * them, for functions whose preflight never named the allowed methods
 * (_shared/cors.ts does name them).
 */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON response using supplied CORS headers or the existing default headers. */
export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = corsHeaders,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
