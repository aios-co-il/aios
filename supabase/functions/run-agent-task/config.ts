export const UI_TASK_MODES = new Set([
  "sales",
  "support",
  "copywriting",
  "analyst",
  "scheduler",
  "onboarding",
]);

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

export const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
