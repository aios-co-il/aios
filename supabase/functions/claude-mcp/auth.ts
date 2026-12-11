import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";

export function bearerFrom(req: Request): string | undefined {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) {
    return undefined;
  }
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : undefined;
}

/** Whether the caller's bearer equals CLAUDE_MCP_BEARER, compared in constant time. Unset secret: false. */
export function hasMcpBearer(
  bearer: string | undefined,
  secret: string | undefined,
): boolean {
  const want = (secret || "").trim();
  return Boolean(want && bearer && timingSafeEqualStr(bearer, want));
}

// Resolve who is asking (tenant + agent), from the caller's bearer. All "Claude"
// connections share the same CLAUDE_MCP_BEARER, so this only disambiguates when
// a single ready connection matches; otherwise we fall back to the configured
// default tenant. The model never has to pass a UUID.
export async function resolveContext(
  bearer: string | undefined,
): Promise<{ tenantId: string | null; agentId: string | null }> {
  const fallback = {
    tenantId: Deno.env.get("CLAUDE_DEFAULT_TENANT_ID") || null,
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
