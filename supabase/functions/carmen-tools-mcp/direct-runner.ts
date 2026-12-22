const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const TOOLS_TTL_MS = 5 * 60_000;

/** CORS headers for carmen-tools-mcp HTTP responses. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

/** Authenticated caller context for carmen-tools-mcp. */
export type Ctx = { tenantId: string; userId: string; caller: string };

type DirectToolDef = {
  name: string;
  description?: string;
  requires_approval?: boolean;
  parameters?: Record<string, unknown>;
};

let toolsCache: { at: number; tools: Array<Record<string, unknown>> } | null =
  null;

/** Formats a JSON-RPC success response. */
export function rpcResult(id: unknown, result: unknown): Response {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

/** Formats an MCP text tool result response. */
export function rpcTextResult(
  id: unknown,
  text: string,
  isError: boolean,
): Response {
  return rpcResult(id, { content: [{ type: "text", text }], isError });
}

/** Formats a JSON-RPC error response. */
export function rpcError(
  id: unknown,
  code: number,
  message: string,
  httpStatus = 200,
): Response {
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

/** Extracts candidate bearer keys from Authorization header or ?key= query param. */
export function presentedKeys(req: Request, url: URL): Array<string> {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  return [m?.[1]?.trim() || "", (url.searchParams.get("key") || "").trim()];
}

/** Runs one direct_tool request against run-ai-agent as the configured caller. */
export async function runDirect(
  ctx: Ctx,
  direct: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      direct_tool: { ...direct, caller: ctx.caller },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data?.error || `run-ai-agent ${res.status}`));
  }
  return data;
}

/** Lists Carmen's direct tools from run-ai-agent with a 5-minute in-memory cache. */
export async function listDirectTools(
  ctx: Ctx,
): Promise<Array<Record<string, unknown>>> {
  if (toolsCache && Date.now() - toolsCache.at < TOOLS_TTL_MS) {
    return toolsCache.tools;
  }
  const data = await runDirect(ctx, { action: "list" });
  const rawTools = Array.isArray(data.tools)
    ? (data.tools as Array<DirectToolDef>)
    : [];
  const tools = rawTools.map((t) => ({
    name: t.name,
    description:
      (t.requires_approval ? "[queued for David's approval] " : "") +
      String(t.description || ""),
    inputSchema: t.parameters || { type: "object", properties: {} },
  }));
  toolsCache = { at: Date.now(), tools };
  return tools;
}
