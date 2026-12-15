// carmen-tools-mcp — Carmen's own tools as an MCP server, plus Cursor two-way pipe tools.
// URL: …/functions/v1/carmen-tools-mcp/mcp   (Streamable HTTP; plain JSON-RPC on the root)
// Auth: Authorization: Bearer <CARMEN_TOOLS_MCP_BEARER>, or ?key=<same>
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  wantsStreamableHttp,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";
import {
  CURSOR_HANDOFF_TOOLS,
  callCursorHandoffTool,
  isCursorHandoffTool,
} from "./cursor-handoff-tools.ts";
import {
  corsHeaders,
  listDirectTools,
  presentedKeys,
  rpcError,
  rpcResult,
  rpcTextResult,
  runDirect,
  type Ctx,
} from "./direct-runner.ts";
import { SERVER_HANDSHAKE, SERVER_INFO } from "./instructions.ts";

const PROTOCOL_VERSION = "2024-11-05";
const DEFAULT_USER_ID = "ac7b2493-dcfa-47d8-80cc-b3900a406c46"; // David
const MAX_RESULT = 60_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const url = new URL(req.url);
  const streamable =
    wantsStreamableHttp(req, url.pathname) || isStreamableMcpPath(url.pathname);

  function fail(code: number, message: string, status: number) {
    return streamable
      ? handleStreamableMcpRequest(req, async (msg) =>
          rpcError(msg.id, code, message, status),
        )
      : rpcError(null, code, message, status);
  }

  const secret = Deno.env.get("CARMEN_TOOLS_MCP_BEARER") || "";
  if (!secret) {
    return fail(-32002, "CARMEN_TOOLS_MCP_BEARER is not configured", 503);
  }
  if (!presentedKeys(req, url).some((k) => timingSafeEqualStr(k, secret))) {
    return fail(-32001, "Unauthorized", 401);
  }

  const tenantId =
    Deno.env.get("CARMEN_MCP_TENANT_ID") ||
    Deno.env.get("CLAUDE_DEFAULT_TENANT_ID") ||
    "";
  if (!tenantId) {
    return fail(
      -32002,
      "CARMEN_MCP_TENANT_ID (or CLAUDE_DEFAULT_TENANT_ID) is not configured",
      503,
    );
  }

  const ctx: Ctx = {
    tenantId,
    userId: (Deno.env.get("CARMEN_MCP_USER_ID") || DEFAULT_USER_ID).trim(),
    caller:
      (url.searchParams.get("agent") || "agent")
        .replace(/[^a-z0-9_-]/gi, "")
        .slice(0, 40) || "agent",
  };

  if (streamable) {
    return handleStreamableMcpRequest(req, (msg) => handleRpc(msg, ctx));
  }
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

/** Handles one JSON-RPC request for carmen-tools-mcp. */
async function handleRpc(msg: McpRpcMessage, ctx: Ctx): Promise<Response> {
  const { id, method, params } = msg ?? {};
  const rpcParams = (params ?? {}) as Record<string, unknown>;
  try {
    switch (method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion:
            typeof rpcParams.protocolVersion === "string"
              ? rpcParams.protocolVersion
              : PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          ...SERVER_HANDSHAKE,
        });
      case "notifications/initialized":
      case "initialized":
        return new Response("", { status: 202, headers: corsHeaders });
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, {
          tools: [...(await listDirectTools(ctx)), ...CURSOR_HANDOFF_TOOLS],
        });
      case "tools/call":
        return await handleToolCall(id, rpcParams, ctx);
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[carmen-tools-mcp]", message);
    return rpcError(id, -32603, `Internal error: ${message}`);
  }
}

/** Dispatches tools/call to local Cursor handoff tools or run-ai-agent. */
async function handleToolCall(
  id: unknown,
  rpcParams: Record<string, unknown>,
  ctx: Ctx,
): Promise<Response> {
  const name = String(rpcParams.name || "");
  const args = (rpcParams.arguments ?? {}) as Record<string, unknown>;
  try {
    if (isCursorHandoffTool(name)) {
      const result = await callCursorHandoffTool(name, args, ctx.tenantId);
      return rpcTextResult(
        id,
        JSON.stringify(result).slice(0, MAX_RESULT),
        false,
      );
    }
    const data = await runDirect(ctx, { action: "call", name, args });
    const result = data.result as Record<string, unknown> | undefined;
    return rpcTextResult(
      id,
      JSON.stringify(result ?? null).slice(0, MAX_RESULT),
      !!result?.error,
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return rpcTextResult(id, `❌ ${message}`, true);
  }
}
