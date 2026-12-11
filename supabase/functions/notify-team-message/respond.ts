// The function's JSON answers, open to the browser (CORS).

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with CORS headers. */
export function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** An error's message, or undefined when it has none. */
export function messageOf(err: unknown): unknown {
  return err && typeof err === "object" && "message" in err
    ? err.message
    : undefined;
}
