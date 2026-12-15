import type { Reply } from "./decision.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

/** JSON response with this function's CORS headers. */
export function reply({ status, body }: Reply): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

/** `body` as JSON with this function's CORS headers. */
export function respond(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
