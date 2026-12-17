import { type SyncRefusal } from "./sync-access.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** Return the existing access refusal without exposing lookup details. */
export function refused(refusal: SyncRefusal): Response {
  return new Response(JSON.stringify({ error: refusal.error }), {
    status: refusal.status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
