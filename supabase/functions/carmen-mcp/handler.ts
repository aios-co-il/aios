// The carmen-mcp request handler: setup info on GET, then the bearer,
// the tenant and the acting user, then JSON-RPC over legacy POST or
// Streamable HTTP (…/mcp).
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  type McpRpcMessage,
  wantsStreamableHttp,
} from "../_shared/mcp-streamable-http.ts";
import {
  bearerFrom,
  corsHeaders,
  GROK_MCP_URL,
  requiredBearer,
  resolveTenantId,
  resolveUserId,
  SERVER_INFO,
} from "./config.ts";
import { handleRpcMessage, type RpcCtx } from "./rpc-message.ts";
import { authFailure, rpcError } from "./rpc.ts";
import { TOOLS } from "./tools.ts";

export async function handleCarmenMcp(req: Request): Promise<Response> {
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
        streamable_http: GROK_MCP_URL,
        setup:
          "Grok Bot → Settings → Plugins → custom MCP → URL must end with /mcp + Authorization Bearer CARMEN_MCP_BEARER",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const bearer = requiredBearer();
  if (!bearer) {
    if (streamable) {
      return handleStreamableMcpRequest(req, async (msg) =>
        authFailure(
          msg.id,
          "CARMEN_MCP_BEARER secret is not configured on the server",
          503,
        ),
      );
    }
    return rpcError(
      null,
      -32002,
      "CARMEN_MCP_BEARER secret is not configured on the server",
      503,
    );
  }
  if (bearerFrom(req) !== bearer) {
    if (streamable) {
      return handleStreamableMcpRequest(req, async (msg) =>
        authFailure(
          msg.id,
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

  const tenantId = resolveTenantId();
  if (!tenantId) {
    if (streamable) {
      return handleStreamableMcpRequest(req, async (msg) =>
        authFailure(
          msg.id,
          "CARMEN_MCP_TENANT_ID (or CLAUDE_DEFAULT_TENANT_ID) is not configured",
          503,
        ),
      );
    }
    return rpcError(
      null,
      -32002,
      "CARMEN_MCP_TENANT_ID (or CLAUDE_DEFAULT_TENANT_ID) is not configured",
      503,
    );
  }

  const ctx: RpcCtx = {
    tenantId,
    userId: resolveUserId(),
    grokMode: streamable,
  };

  if (streamable) {
    return handleStreamableMcpRequest(req, (msg) => handleRpcMessage(msg, ctx));
  }

  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  return handleRpcMessage(msg, ctx);
}
