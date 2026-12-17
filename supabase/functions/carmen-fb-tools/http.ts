export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

export function err(message: string, status = 400, extra: object = {}) {
  return new Response(JSON.stringify({ error: message, ...extra }), {
    status,
    headers: corsHeaders,
  });
}
export function ok(payload: object) {
  return new Response(JSON.stringify({ success: true, ...payload }), {
    status: 200,
    headers: corsHeaders,
  });
}
