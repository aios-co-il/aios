/** The CORS headers and JSON answers of merge-duplicate-leads. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with the CORS headers. */
export function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

/**
 * A run that stopped on a failed move: the error, plus what the groups merged
 * before it did (their details included). The failed group deleted nothing;
 * rows it moved before the failure stay on its surviving lead.
 */
export function stoppedRunResponse(results: object, error: unknown): Response {
  const message = error instanceof Error ? error.message : String(error);
  console.error("merge-duplicate-leads stopped:", message);
  return respond(500, { error: message, stopped: true, ...results });
}
