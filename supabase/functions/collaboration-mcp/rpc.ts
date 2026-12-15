// JSON-RPC answers and the MCP method dispatch.

import {
  compactToolsForGrok,
  grokCompatibleInitializeResult,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { corsHeaders, PROTOCOL_VERSION, SERVER_INFO } from "./config.ts";
import { callTool } from "./tools/call.ts";
import { TOOLS } from "./tools/definitions.ts";

export function rpcResult(id: unknown, result: unknown) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}
export function rpcError(
  id: unknown,
  code: number,
  message: string,
  status = 200,
) {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message },
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}

export async function dispatch(
  message: McpRpcMessage,
  ctx: { grokMode: boolean; tenantId: string | null },
): Promise<Response> {
  try {
    if (message.method === "initialize") {
      const clientProtocol =
        typeof message.params?.protocolVersion === "string"
          ? message.params.protocolVersion
          : undefined;
      return rpcResult(
        message.id,
        ctx.grokMode
          ? grokCompatibleInitializeResult(clientProtocol, SERVER_INFO)
          : {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: { tools: {} },
              serverInfo: SERVER_INFO,
            },
      );
    }
    if (message.method === "notifications/initialized") {
      return new Response(null, { status: 202, headers: corsHeaders });
    }
    if (message.method === "tools/list") {
      return rpcResult(message.id, {
        tools: ctx.grokMode ? compactToolsForGrok(TOOLS) : TOOLS,
      });
    }
    if (message.method === "tools/call") {
      const params = (message.params || {}) as Record<string, unknown>;
      const text = await callTool(
        String(params.name || ""),
        (params.arguments || {}) as Record<string, unknown>,
        ctx.tenantId,
      );
      return rpcResult(message.id, {
        content: [{ type: "text", text }],
        isError: false,
      });
    }
    return rpcError(message.id, -32601, `Method not found: ${message.method}`);
  } catch (error) {
    return rpcResult(message.id, {
      content: [
        {
          type: "text",
          text: error instanceof Error ? error.message : String(error),
        },
      ],
      isError: true,
    });
  }
}
