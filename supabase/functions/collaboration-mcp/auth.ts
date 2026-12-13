// Bearer gate and the tenant a bearer works in.

import { sb } from "./config.ts";

export function bearerFrom(req: Request): string | undefined {
  const match = (req.headers.get("authorization") || "").match(
    /^Bearer\s+(.+)$/i,
  );
  return match?.[1]?.trim();
}

function acceptedBearers(): Array<string> {
  return [
    "COLLABORATION_MCP_BEARER",
    "CURSOR_MCP_BEARER",
    "GROK_MCP_BEARER",
    "CARMEN_MCP_BEARER",
  ]
    .map((key) => Deno.env.get(key) || "")
    .filter(Boolean);
}

export function authorized(bearer?: string): boolean {
  const allowed = acceptedBearers();
  return allowed.length > 0 && !!bearer && allowed.includes(bearer);
}

export async function tenantForBearer(bearer?: string): Promise<string | null> {
  if (bearer) {
    const { data } = await sb()
      .from("agent_mcp_connections")
      .select("tenant_id")
      .eq("state", "ready")
      .filter("oauth_tokens->>bearer", "eq", bearer);
    const tenants = [
      ...new Set(
        (data || [])
          .map((row: { tenant_id: string | null }) => row.tenant_id)
          .filter(Boolean),
      ),
    ];
    if (tenants.length === 1) {
      return tenants[0] as string;
    }
  }
  return (
    Deno.env.get("COLLABORATION_DEFAULT_TENANT_ID") ||
    Deno.env.get("CURSOR_DEFAULT_TENANT_ID") ||
    null
  );
}
