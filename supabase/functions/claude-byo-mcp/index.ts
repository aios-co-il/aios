// claude-byo-mcp — AIOS data for a client's own Claude routine (AIOS × Claude, BYO Claude).
//
// URL: …/functions/v1/claude-byo-mcp/mcp   (Streamable HTTP; plain JSON-RPC on the root)
// Auth: Authorization: Bearer <client token> (or ?key=), issued by claude_mcp_token_issue.
// The token names one org and one user; both come from it, never from the request. A token
// stops working when the org's claude_byo_enabled switch is off, its link is disabled, it is
// revoked, or the user left the org (claude_mcp_token_resolve).
//
// Tools: a read-only allowlist of Carmen's tools, run through run-ai-agent (direct_tool) as
// the token's user, plus pa_memory_read / pa_memory_write on tenant_pa_memory for the token's
// org. pa_memory_write is the one write: any token holder can replace org-wide memory notes,
// which later sessions read, so treat memory as untrusted input. Sends and deletes are not exposed. See ./policy.ts.
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  wantsStreamableHttp,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import {
  bearerFromHeader,
  isAllowedReadTool,
  isPaMemoryTool,
  PA_MEMORY_TOOL_DEFS,
  parseMemoryWrite,
  sha256Hex,
} from "./policy.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const SERVER_INFO = { name: "claude-byo-mcp", version: "1.0.0" };
const PROTOCOL_VERSION = "2024-11-05";
const MAX_RESULT = 60_000;
const TOOLS_TTL_MS = 5 * 60_000;

type Ctx = { tenantId: string; userId: string };

function rpcResult(id: unknown, result: unknown) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

function rpcError(
  id: unknown,
  code: number,
  message: string,
  httpStatus = 200,
) {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message },
    }),
    {
      status: httpStatus,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

const restHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function resolveToken(token: string): Promise<Ctx | null> {
  if (!token) return null;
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
  const rows = await res.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.tenant_id || !row?.user_id) return null;
  return { tenantId: row.tenant_id, userId: row.user_id };
}

async function runDirect(
  ctx: Ctx,
  direct: Record<string, unknown>,
): Promise<any> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      direct_tool: { ...direct, caller: "claude-byo" },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(String(data?.error || `run-ai-agent ${res.status}`));
  return data;
}

// run-ai-agent builds the tool list per org (agent settings, role), so the cache is per org.
const toolsCache = new Map<string, { at: number; tools: Array<any> }>();

async function listTools(ctx: Ctx) {
  let cached = toolsCache.get(ctx.tenantId);
  if (!cached || Date.now() - cached.at >= TOOLS_TTL_MS) {
    const data = await runDirect(ctx, { action: "list" });
    const tools = (data.tools || [])
      .filter((t: any) => isAllowedReadTool(String(t.name)))
      .map((t: any) => ({
        name: t.name,
        description: String(t.description || ""),
        inputSchema: t.parameters || { type: "object", properties: {} },
      }));
    cached = { at: Date.now(), tools };
    toolsCache.set(ctx.tenantId, cached);
  }
  return [...cached.tools, ...PA_MEMORY_TOOL_DEFS];
}

async function memoryTool(
  ctx: Ctx,
  name: string,
  args: Record<string, unknown>,
) {
  const tenant = encodeURIComponent(ctx.tenantId);
  if (name === "pa_memory_read") {
    const key = typeof args.key === "string" ? args.key : "";
    const filter = key ? `&key=eq.${encodeURIComponent(key)}` : "";
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tenant_pa_memory?select=key,content,updated_at&tenant_id=eq.${tenant}${filter}&order=key&limit=200`,
      { headers: restHeaders },
    );
    if (!res.ok) throw new Error(`memory read ${res.status}`);
    return await res.json();
  }
  const parsed = parseMemoryWrite(args);
  if ("error" in parsed) return { error: parsed.error };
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
  if (!res.ok) throw new Error(`memory write ${res.status}`);
  return { ok: true, key: parsed.key };
}

async function handleRpc(msg: McpRpcMessage, ctx: Ctx): Promise<Response> {
  const { id, method, params } = msg ?? {};
  try {
    switch (method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion:
            typeof (params as any)?.protocolVersion === "string"
              ? (params as any).protocolVersion
              : PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        });
      case "notifications/initialized":
      case "initialized":
        return new Response("", { status: 202, headers: corsHeaders });
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, { tools: await listTools(ctx) });
      case "tools/call": {
        const name = String((params as any)?.name || "");
        const args = ((params as any)?.arguments ?? {}) as Record<
          string,
          unknown
        >;
        try {
          let result: unknown;
          if (isPaMemoryTool(name)) {
            result = await memoryTool(ctx, name, args);
          } else if (isAllowedReadTool(name)) {
            result =
              (await runDirect(ctx, { action: "call", name, args })).result ??
              null;
          } else {
            return rpcResult(id, {
              content: [
                { type: "text", text: `❌ Tool not available: ${name}` },
              ],
              isError: true,
            });
          }
          return rpcResult(id, {
            content: [
              {
                type: "text",
                text: JSON.stringify(result).slice(0, MAX_RESULT),
              },
            ],
            isError: !!(result as any)?.error,
          });
        } catch (e: any) {
          return rpcResult(id, {
            content: [{ type: "text", text: `❌ ${String(e?.message ?? e)}` }],
            isError: true,
          });
        }
      }
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e: any) {
    console.error("[claude-byo-mcp]", e?.message ?? e);
    return rpcError(id, -32603, `Internal error: ${String(e?.message ?? e)}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  const streamable =
    wantsStreamableHttp(req, url.pathname) || isStreamableMcpPath(url.pathname);

  const fail = (code: number, message: string, status: number) =>
    streamable
      ? handleStreamableMcpRequest(req, async (msg) =>
          rpcError(msg.id, code, message, status),
        )
      : rpcError(null, code, message, status);

  const token =
    bearerFromHeader(req.headers.get("authorization")) ||
    (url.searchParams.get("key") || "").trim();
  const ctx = await resolveToken(token);
  if (!ctx) return fail(-32001, "Unauthorized", 401);

  if (streamable)
    return handleStreamableMcpRequest(req, (msg) => handleRpc(msg, ctx));
  if (req.method === "GET") {
    return new Response(
      JSON.stringify({
        ok: true,
        server: SERVER_INFO,
        streamable_http: `${url.origin}${url.pathname.replace(/\/$/, "")}/mcp`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  return handleRpc(msg, ctx);
});
