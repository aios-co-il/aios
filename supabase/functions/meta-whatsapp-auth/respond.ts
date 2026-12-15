// The JSON answer every action sends, readable from the browser.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON response that is never cached. */
export function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/** An error's message, or `fallback` for anything thrown that is not an Error. */
export function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** The values in first-seen order, without empty strings or repeats. */
export function unique(values: Array<string>): Array<string> {
  return values.filter(
    (value, index) => value && values.indexOf(value) === index,
  );
}
