// claude-group-mcp — what a WhatsApp group's own Claude run may reach (20270101140000).
//
// URL: …/functions/v1/claude-group-mcp/mcp   (Streamable HTTP; plain JSON-RPC on the root)
//
// The server has no sign-in and serves no person: every tool call carries the request_id and
// one-time reply_key that came with one group message, and the database turns them into that
// message's org and group (claude_group_request_chat). Without them nothing is readable, and no
// argument can name another group, client, member or org. Everyone in the group reads the answer,
// so a tool added here may return only what the whole group may see.
import {
  handleStreamableMcpRequest,
  type McpRpcMessage,
  wantsStreamableHttp,
} from "../_shared/mcp-streamable-http.ts";
import {
  corsHeaders,
  errorMessage,
  jsonResponse,
  rpcError,
  rpcResult,
  toolResult,
  toolText,
} from "../_shared/mcp-rpc.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { GROUP_TOOL_DEFS } from "./tool-defs.ts";
import { callGroupTool } from "./tools.ts";

const SERVER_INFO = { name: "claude-group-mcp", version: "1.0.0" };
const PROTOCOL_VERSION = "2024-11-05";

/** Runs one tool; a failure is logged and told in general words only. */
async function callTool(
  id: unknown,
  params: Record<string, unknown>,
): Promise<Response> {
  const name = String(params.name || "");
  try {
    const args = (params.arguments ?? {}) as Record<string, unknown>;
    return toolResult(id, await callGroupTool(serviceClient(), name, args));
  } catch (e) {
    console.error(`[claude-group-mcp] tool ${name} failed`, errorMessage(e));
    return toolText(id, "❌ The tool failed, try again", true);
  }
}

/** Answers one JSON-RPC message. */
async function handleRpc(msg: McpRpcMessage): Promise<Response> {
  const { id, method } = msg ?? {};
  const params = msg?.params ?? {};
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
      return rpcResult(id, { tools: GROUP_TOOL_DEFS });
    case "tools/call":
      return await callTool(id, params);
    default:
      return rpcError(id, -32601, "Method not found");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (wantsStreamableHttp(req, new URL(req.url).pathname)) {
    return handleStreamableMcpRequest(req, handleRpc);
  }
  if (req.method === "GET") {
    return jsonResponse({ ok: true, server: SERVER_INFO });
  }
  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch (e) {
    console.warn("[claude-group-mcp] parse error", errorMessage(e));
    return rpcError(null, -32700, "Parse error");
  }
  return handleRpc(msg);
});
