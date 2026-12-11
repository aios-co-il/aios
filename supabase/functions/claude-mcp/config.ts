export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";

export const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export const ANTHROPIC_BETA =
  Deno.env.get("CLAUDE_ROUTINE_BETA") || "experimental-cc-routine-2026-04-01";

export const ANTHROPIC_VERSION = "2023-06-01";

export const SERVER_INFO = { name: "claude-mcp", version: "1.6.0" };

export const PROTOCOL_VERSION = "2024-11-05";

export const MAX_TEXT = 65_536;
