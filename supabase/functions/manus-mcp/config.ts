export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";

export const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

export const MANUS_API_BASE = "https://api.manus.ai";

// AfterLead project — tasks created here automatically inherit all project instructions + credentials.
export const MANUS_PROJECT_ID =
  Deno.env.get("MANUS_PROJECT_ID") || "oGUi7vCRzcPqA52KetUXnL";

// How long (ms) an active task is considered "continuable" for session reuse.
export const SESSION_REUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

// 24 hours

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export const SERVER_INFO = { name: "manus-mcp", version: "2.1.0" };

export const PROTOCOL_VERSION = "2024-11-05";
