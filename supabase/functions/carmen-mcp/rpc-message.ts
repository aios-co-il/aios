import { thrownMessage } from "../_shared/carmen-tools/error.ts";
import {
  compactToolsForGrok,
  grokCompatibleInitializeResult,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { corsHeaders, PROTOCOL_VERSION, SERVER_INFO } from "./config.ts";
import { rpcError, rpcResult } from "./rpc.ts";
import { type CarmenArguments, handleToolCall } from "./tool-call.ts";
import { TOOLS } from "./tools.ts";

// Answers one JSON-RPC message: initialize, ping, tools/list and
// tools/call (compact shapes for Grok Bot's Streamable HTTP client).

export type RpcCtx = { tenantId: string; userId: string; grokMode: boolean };

/** Answer one transport message in its already resolved caller context. */
export async function handleRpcMessage(
  msg: McpRpcMessage,
  ctx: RpcCtx,
): Promise<Response> {
  const { id, method, params } = msg ?? {};
  const clientProtocol =
    typeof params?.protocolVersion === "string"
      ? params.protocolVersion
      : undefined;

  try {
    switch (method) {
      case "initialize":
        return rpcResult(
          id,
          ctx.grokMode
            ? grokCompatibleInitializeResult(clientProtocol, SERVER_INFO)
            : {
                protocolVersion: PROTOCOL_VERSION,
                capabilities: { tools: {} },
                serverInfo: SERVER_INFO,
              },
        );
      case "notifications/initialized":
      case "initialized":
        return new Response("", { status: 202, headers: corsHeaders });
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, {
          tools: ctx.grokMode ? compactToolsForGrok(TOOLS) : TOOLS,
        });
      case "tools/call": {
        const toolName = params?.name as string;
        const toolArgs = (params?.arguments ?? {}) as CarmenArguments;
        try {
          const text = await handleToolCall(toolName, toolArgs, ctx);
          return rpcResult(id, { content: [{ type: "text", text }] });
        } catch (e) {
          return rpcResult(id, {
            content: [
              { type: "text", text: `❌ ${String(thrownMessage(e) ?? e)}` },
            ],
            isError: true,
          });
        }
      }
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    console.error("[carmen-mcp]", thrownMessage(e) ?? e);
    return rpcError(
      id,
      -32603,
      `Internal error: ${String(thrownMessage(e) ?? e)}`,
    );
  }
}
