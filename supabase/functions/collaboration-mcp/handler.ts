// The served request: CORS preflight, bearer gate, tenant lookup, then the
// streamable HTTP transport, the info GET or a plain JSON-RPC POST.

import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  type McpRpcMessage,
  wantsStreamableHttp,
} from "../_shared/mcp-streamable-http.ts";
import { authorized, bearerFrom, tenantForBearer } from "./auth.ts";
import { corsHeaders, SERVER_INFO } from "./config.ts";
import { dispatch, rpcError } from "./rpc.ts";
import { TOOLS } from "./tools/definitions.ts";

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  const bearer = bearerFrom(req);
  if (!authorized(bearer)) {
    return rpcError(null, -32001, "Unauthorized", 401);
  }
  const tenantId = await tenantForBearer(bearer);
  const pathname = new URL(req.url).pathname;
  if (isStreamableMcpPath(pathname) || wantsStreamableHttp(req, pathname)) {
    const grokMode = (req.headers.get("user-agent") || "")
      .toLowerCase()
      .includes("grok");
    return handleStreamableMcpRequest(req, (message) =>
      dispatch(message, { grokMode, tenantId }),
    );
  }
  if (req.method === "GET") {
    return new Response(
      JSON.stringify({
        ok: true,
        server: SERVER_INFO,
        tools: TOOLS.map((tool) => tool.name),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
  if (req.method !== "POST") {
    return rpcError(null, -32600, "POST required", 405);
  }
  return dispatch((await req.json()) as McpRpcMessage, {
    grokMode: false,
    tenantId,
  });
}
