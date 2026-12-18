import { PROTOCOL_VERSION, SERVER_INFO, corsHeaders } from "./config.ts";
import {
  compactToolsForGrok,
  grokCompatibleInitializeResult,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { TOOLS } from "./tools/schemas.ts";
import { resolveContext } from "./auth.ts";
import { ChannelReplyValidationError } from "../_shared/agent-channel/ingest/errors.ts";
import { handleToolCall } from "./tools/handlers.ts";

function rpcResult(id: unknown, result: unknown) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

export function rpcError(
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

export type RpcCtx = {
  tenantId: string | null;
  agentId: string | null;
  grokMode: boolean;
};

export async function handleRpcMessage(
  msg: McpRpcMessage,
  ctx: RpcCtx,
  bearer: string | undefined,
): Promise<Response> {
  const { id, method, params } = msg ?? {};
  const clientProtocol =
    typeof (params as any)?.protocolVersion === "string"
      ? (params as any).protocolVersion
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
        const name = params?.name as string;
        const args = (params?.arguments ?? {}) as Record<string, any>;
        try {
          const callCtx =
            ctx.tenantId || ctx.agentId
              ? { tenantId: ctx.tenantId, agentId: ctx.agentId }
              : await resolveContext(bearer);
          const text = await handleToolCall(name, args, callCtx);
          return rpcResult(id, { content: [{ type: "text", text }] });
        } catch (e: unknown) {
          if (e instanceof ChannelReplyValidationError) {
            return rpcError(id, -32000, e.message, e.httpStatus);
          }
          return rpcResult(id, {
            content: [
              {
                type: "text",
                text: `❌ ${String((e as Error)?.message ?? e)}`,
              },
            ],
            isError: true,
          });
        }
      }
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e: any) {
    console.error("[cursor-mcp]", e?.message ?? e);
    return rpcError(id, -32603, `Internal error: ${String(e?.message ?? e)}`);
  }
}
