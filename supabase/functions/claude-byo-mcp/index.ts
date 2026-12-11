// claude-byo-mcp — AIOS data for a client's own Claude (AIOS × Claude, BYO Claude).
//
// URL: …/functions/v1/claude-byo-mcp/mcp   (Streamable HTTP; plain JSON-RPC on the root)
// Auth: Authorization: Bearer <client token>, or ?key=<token> for claude.ai custom connectors
// added by URL. Tokens are issued by claude_mcp_token_issue. The token names one org and one
// user; both come from it, never from the request. A token stops working when the org's
// claude_byo_enabled switch is off, its link is disabled, it is revoked, or the user left the
// org (claude_mcp_token_resolve).
//
// Tools: Carmen's tools run through run-ai-agent (direct_tool) as the token's user. A 'read'
// token gets a read-only allowlist; a 'write' token gets the user's whole direct pool, where
// run-ai-agent applies their role, drops blocked tools and queues sends, deletes, access and
// money changes in the org's approval queue (_shared/carmen-direct-tools.mjs). Plus pa_memory_read / pa_memory_write on
// tenant_pa_memory for the token's org (pa_memory_write needs a write token): a write token holder can replace org-wide memory notes,
// which later sessions read, so treat memory as untrusted input. See ./policy.ts.
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  wantsStreamableHttp,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { bearerFromHeader, isPaMemoryTool, isToolInScope } from "./policy.ts";
import {
  corsHeaders,
  errorMessage,
  jsonResponse,
  rpcError,
  rpcResult,
  SERVER_INFO,
  toolText,
} from "./rpc.ts";
import {
  type Ctx,
  listTools,
  memoryTool,
  resolveToken,
  runDirect,
} from "./store.ts";

const PROTOCOL_VERSION = "2024-11-05";
const MAX_RESULT = 60_000;

type RpcParams = {
  protocolVersion?: unknown;
  name?: unknown;
  arguments?: unknown;
};

async function callTool(
  id: unknown,
  params: RpcParams,
  ctx: Ctx,
): Promise<Response> {
  const name = String(params.name || "");
  const args = (params.arguments ?? {}) as Record<string, unknown>;
  try {
    let result: unknown;
    if (isPaMemoryTool(name, ctx.scope)) {
      result = await memoryTool(ctx, name, args);
    } else if (isToolInScope(name, ctx.scope)) {
      result =
        (await runDirect(ctx, { action: "call", name, args })).result ?? null;
    } else {
      console.warn(`[claude-byo-mcp] refused tool ${name}`);
      return toolText(id, `❌ Tool not available: ${name}`, true);
    }
    const failed = Boolean((result as { error?: unknown } | null)?.error);
    return toolText(id, JSON.stringify(result).slice(0, MAX_RESULT), failed);
  } catch (e) {
    console.error(`[claude-byo-mcp] tool ${name} failed`, errorMessage(e));
    return toolText(id, `❌ ${errorMessage(e)}`, true);
  }
}

async function handleRpc(msg: McpRpcMessage, ctx: Ctx): Promise<Response> {
  const { id, method } = msg ?? {};
  const params = (msg?.params ?? {}) as RpcParams;
  try {
    switch (method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion:
            typeof params.protocolVersion === "string"
              ? params.protocolVersion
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
      case "tools/call":
        return await callTool(id, params, ctx);
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    console.error("[claude-byo-mcp]", errorMessage(e));
    return rpcError(id, -32603, `Internal error: ${errorMessage(e)}`);
  }
}

function unauthorized(
  req: Request,
  streamable: boolean,
): Response | Promise<Response> {
  console.warn("[claude-byo-mcp] unauthorized request");
  if (!streamable) {
    return rpcError(null, -32001, "Unauthorized", 401);
  }
  return handleStreamableMcpRequest(req, async (msg) =>
    rpcError(msg.id, -32001, "Unauthorized", 401),
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const url = new URL(req.url);
  const streamable =
    wantsStreamableHttp(req, url.pathname) || isStreamableMcpPath(url.pathname);
  const token =
    bearerFromHeader(req.headers.get("authorization")) ||
    (url.searchParams.get("key") || "").trim();
  const ctx = await resolveToken(token);
  if (!ctx) {
    return unauthorized(req, streamable);
  }
  if (streamable) {
    return handleStreamableMcpRequest(req, (msg) => handleRpc(msg, ctx));
  }
  if (req.method === "GET") {
    const base = `${url.origin}${url.pathname.replace(/\/$/, "")}`;
    return jsonResponse({
      ok: true,
      server: SERVER_INFO,
      streamable_http: `${base}/mcp`,
    });
  }
  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch (e) {
    console.warn("[claude-byo-mcp] parse error", errorMessage(e));
    return rpcError(null, -32700, "Parse error");
  }
  return handleRpc(msg, ctx);
});
