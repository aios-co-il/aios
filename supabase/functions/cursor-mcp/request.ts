import {
  CURSOR_MCP_STREAMABLE_URL,
  SERVER_INFO,
  corsHeaders,
} from "./config.ts";
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  wantsStreamableHttp,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import { TOOLS } from "./tools/schemas.ts";
import { bearerFrom, isAuthorizedBearer, isReplyOnlyBearer } from "./auth.ts";
import { handleRpcMessage, rpcError, type RpcCtx } from "./rpc.ts";

/** Answers one MCP request: health GET, bearer check, then JSON-RPC or streamable HTTP. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const pathname = new URL(req.url).pathname;
  const streamable =
    wantsStreamableHttp(req, pathname) || isStreamableMcpPath(pathname);

  if (!streamable && req.method === "GET") {
    return new Response(
      JSON.stringify({
        ok: true,
        server: SERVER_INFO,
        tools: TOOLS.map((t) => t.name),
        streamable_http: CURSOR_MCP_STREAMABLE_URL,
        setup:
          "Grok Bot direct → /mcp + GROK_CURSOR_MCP_BEARER. Carmen → /cursor-mcp + CURSOR_MCP_BEARER.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const bearer = bearerFrom(req);
  if (!isAuthorizedBearer(bearer)) {
    if (streamable) {
      return handleStreamableMcpRequest(req, async (msg) =>
        rpcError(
          msg.id,
          -32001,
          "Unauthorized: invalid or missing bearer token",
          401,
        ),
      );
    }
    return rpcError(
      null,
      -32001,
      "Unauthorized: invalid or missing bearer token",
      401,
    );
  }

  const ctx: RpcCtx = {
    tenantId: null,
    agentId: null,
    grokMode: streamable,
    replyOnly: isReplyOnlyBearer(bearer),
  };

  if (streamable) {
    return handleStreamableMcpRequest(req, (msg) =>
      handleRpcMessage(msg, ctx, bearer),
    );
  }

  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  return handleRpcMessage(msg, ctx, bearer);
}
