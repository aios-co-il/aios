import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";

/** Tools a Cursor Cloud Agent may call with CURSOR_AGENT_REPLY_BEARER: answering its handoff only. */
export const REPLY_ONLY_TOOLS: ReadonlyArray<string> = [
  "reply_to_claude_thread",
];

/** True when the bearer is CURSOR_AGENT_REPLY_BEARER, the key Cursor Cloud Agents hold (.mcp.json). */
export function isReplyOnlyBearer(bearer: string | undefined): boolean {
  const replyBearer = Deno.env.get("CURSOR_AGENT_REPLY_BEARER") || "";
  return !!replyBearer && !!bearer && timingSafeEqualStr(bearer, replyBearer);
}

function acceptedBearers(): Array<string> {
  return [
    Deno.env.get("CURSOR_MCP_BEARER") || "",
    Deno.env.get("GROK_CURSOR_MCP_BEARER") || "",
  ].filter(Boolean);
}

export function isAuthorizedBearer(bearer: string | undefined): boolean {
  if (isReplyOnlyBearer(bearer)) {
    return true;
  }
  const allowed = acceptedBearers();
  if (!allowed.length) {
    return true;
  }
  return !!bearer && allowed.includes(bearer);
}

export function bearerFrom(req: Request): string | undefined {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) {
    return undefined;
  }
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : undefined;
}

export async function resolveContext(
  bearer: string | undefined,
): Promise<{ tenantId: string | null; agentId: string | null }> {
  const fallback = {
    tenantId:
      Deno.env.get("CURSOR_DEFAULT_TENANT_ID") ||
      Deno.env.get("CLAUDE_DEFAULT_TENANT_ID") ||
      null,
    agentId: null as string | null,
  };
  if (!bearer || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return fallback;
  }
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
    const { data } = await sb
      .from("agent_mcp_connections")
      .select("tenant_id, agent_id")
      .eq("state", "ready")
      .filter("oauth_tokens->>bearer", "eq", bearer);
    const rows = (data || []) as Array<{
      tenant_id: string | null;
      agent_id: string | null;
    }>;
    const tenants = Array.from(
      new Set(rows.map((r) => r.tenant_id).filter(Boolean)),
    );
    if (tenants.length === 1) {
      const agents = Array.from(
        new Set(rows.map((r) => r.agent_id).filter(Boolean)),
      );
      return {
        tenantId: tenants[0] as string,
        agentId: agents.length === 1 ? (agents[0] as string) : null,
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}
