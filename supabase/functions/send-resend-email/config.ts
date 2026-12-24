export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

export const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
export const DEFAULT_FROM_EMAIL =
  Deno.env.get("RESEND_FROM_EMAIL") ?? "noreply@aios.co.il";
export const DEFAULT_FROM_NAME = Deno.env.get("RESEND_FROM_NAME") ?? "AIOS";
