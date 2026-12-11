// Data access of claude-byo-mcp: token lookup, Carmen's tools through run-ai-agent, and the
// org's PA memory. The org and user always come from the resolved token (Ctx).
import {
  isToolInScope,
  paMemoryToolDefs,
  parseMemoryWrite,
  sha256Hex,
  type TokenScope,
  tokenScope,
} from "./policy.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const TOOLS_TTL_MS = 5 * 60_000;

export type Ctx = { tenantId: string; userId: string; scope: TokenScope };

type AgentTool = {
  name?: unknown;
  description?: unknown;
  parameters?: unknown;
};
type McpTool = { name: string; description: string; inputSchema: unknown };
type DirectReply = {
  tools?: Array<AgentTool>;
  result?: unknown;
  error?: unknown;
};
type TokenRow = { tenant_id?: string; user_id?: string; scope?: string };

const restHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

export async function resolveToken(token: string): Promise<Ctx | null> {
  if (!token) {
    return null;
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/claude_mcp_token_resolve`,
    {
      method: "POST",
      headers: restHeaders,
      body: JSON.stringify({ p_token_hash: await sha256Hex(token) }),
    },
  );
  if (!res.ok) {
    console.error(`[claude-byo-mcp] token lookup failed: ${res.status}`);
    return null;
  }
  const rows: unknown = await res.json().catch((e) => {
    console.error("[claude-byo-mcp] token lookup body", e);
    return [];
  });
  const row = (Array.isArray(rows) ? rows[0] : null) as TokenRow | null;
  if (!row?.tenant_id || !row?.user_id) {
    return null;
  }
  return {
    tenantId: row.tenant_id,
    userId: row.user_id,
    scope: tokenScope(row.scope),
  };
}

export async function runDirect(
  ctx: Ctx,
  direct: Record<string, unknown>,
): Promise<DirectReply> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: restHeaders,
    body: JSON.stringify({
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      direct_tool: { ...direct, caller: "claude-byo" },
    }),
  });
  const data = (await res.json().catch((e) => {
    console.error("[claude-byo-mcp] run-ai-agent body", e);
    return {};
  })) as DirectReply;
  if (!res.ok) {
    throw new Error(String(data?.error || `run-ai-agent ${res.status}`));
  }
  return data;
}

// run-ai-agent builds the tool list per org and user role, so the cache is per org, user and scope.
const toolsCache = new Map<string, { at: number; tools: Array<McpTool> }>();

export async function listTools(ctx: Ctx): Promise<Array<unknown>> {
  const cacheKey = `${ctx.tenantId}:${ctx.userId}:${ctx.scope}`;
  let cached = toolsCache.get(cacheKey);
  if (!cached || Date.now() - cached.at >= TOOLS_TTL_MS) {
    const data = await runDirect(ctx, { action: "list" });
    const tools = (data.tools || [])
      .filter((t) => isToolInScope(String(t.name), ctx.scope))
      .map((t) => ({
        name: String(t.name),
        description:
          (t.requires_approval
            ? "[queued for your organization's approval] "
            : "") + String(t.description || ""),
        inputSchema: t.parameters || { type: "object", properties: {} },
      }));
    cached = { at: Date.now(), tools };
    toolsCache.set(cacheKey, cached);
  }
  return [...cached.tools, ...paMemoryToolDefs(ctx.scope)];
}

export async function memoryTool(
  ctx: Ctx,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const tenant = encodeURIComponent(ctx.tenantId);
  if (name === "pa_memory_read") {
    const key = typeof args.key === "string" ? args.key : "";
    const filter = key ? `&key=eq.${encodeURIComponent(key)}` : "";
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tenant_pa_memory?select=key,content,updated_at&tenant_id=eq.${tenant}${filter}&order=key&limit=200`,
      { headers: restHeaders },
    );
    if (!res.ok) {
      throw new Error(`memory read ${res.status}`);
    }
    return await res.json();
  }
  const parsed = parseMemoryWrite(args);
  if ("error" in parsed) {
    console.warn(`[claude-byo-mcp] memory write refused: ${parsed.error}`);
    return { error: parsed.error };
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tenant_pa_memory?on_conflict=tenant_id,key`,
    {
      method: "POST",
      headers: {
        ...restHeaders,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        tenant_id: ctx.tenantId,
        key: parsed.key,
        content: parsed.content,
        updated_by: ctx.userId,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`memory write ${res.status}`);
  }
  return { ok: true, key: parsed.key };
}
