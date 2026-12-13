import { corsHeaders } from "../_shared/cors.ts";

const responseHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

/** A JSON answer that is never cached. */
export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders,
  });
}

/** The preflight answer. */
export function preflight(): Response {
  return new Response("ok", { headers: corsHeaders });
}
