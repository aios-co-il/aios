// carmen-mcp settings: Supabase access, CORS, server identity, and the
// bearer, tenant and acting user the function reads from its secrets.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { publicFunctionUrl } from "../_shared/public-api/url.ts";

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

export const SERVER_INFO = { name: "carmen-mcp", version: "1.1.0" };
export const PROTOCOL_VERSION = "2024-11-05";
export const MAX_TEXT = 32_000;
const DEFAULT_USER_ID = "ac7b2493-dcfa-47d8-80cc-b3900a406c46"; // David — full dev-escalation tier
export const GROK_MCP_URL = publicFunctionUrl("carmen-mcp/mcp");

export function bearerFrom(req: Request): string | undefined {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  const m = h?.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : undefined;
}

export function requiredBearer(): string {
  return Deno.env.get("CARMEN_MCP_BEARER") || "";
}

export function sb() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

export function resolveTenantId(): string | null {
  return (
    Deno.env.get("CARMEN_MCP_TENANT_ID") ||
    Deno.env.get("CLAUDE_DEFAULT_TENANT_ID") ||
    Deno.env.get("CURSOR_DEFAULT_TENANT_ID") ||
    null
  );
}

export function resolveUserId(): string {
  const u = Deno.env.get("CARMEN_MCP_USER_ID") || DEFAULT_USER_ID;
  return u.trim();
}
