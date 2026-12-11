import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";

export const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

export const SERVER_INFO = { name: "grok-mcp", version: "1.2.1" };

export const GROK_MCP_STREAMABLE_URL = publicFunctionUrl("grok-mcp/mcp");

export const CURSOR_MCP_STREAMABLE_URL = publicFunctionUrl("cursor-mcp/mcp");

export const CARMEN_MCP_STREAMABLE_URL = publicFunctionUrl("carmen-mcp/mcp");

export const PROTOCOL_VERSION = "2024-11-05";

export const MAX_TEXT = 100_000;

export const DEFAULT_GROK_MODEL = "cursor-grok-4.6-high-fast";

export const STICKY_ENABLED =
  (Deno.env.get("GROK_STICKY") || "true").toLowerCase() !== "false";

export function sbClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}
