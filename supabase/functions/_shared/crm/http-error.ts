/** Keep unexpected CRM exception details in server logs rather than the HTTP response. */
export function crmFailureResponse(corsHeaders: HeadersInit): Response {
  const headers = new Headers(corsHeaders);
  headers.set("Content-Type", "application/json");

  return new Response(JSON.stringify({ error: "CRM request failed" }), {
    status: 500,
    headers,
  });
}
