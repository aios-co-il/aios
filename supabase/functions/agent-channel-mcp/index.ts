import { corsHeaders } from "../_shared/cors.ts";
import { ChannelReplyValidationError } from "../_shared/agent-channel/ingest/errors.ts";
import { isAuthorizedMcpBearer } from "../_shared/mcp-bearer-gate.ts";
import { TOOLS } from "./tool-schemas.ts";
import { handleTool } from "./tools.ts";

const SERVER_INFO = { name: "agent-channel-mcp", version: "1.0.0" };
const PROTOCOL_VERSION = "2024-11-05";

function rpcResult(id: unknown, result: unknown) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

function rpcError(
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

function bearerFrom(req: Request): string | undefined {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) {
    return undefined;
  }
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : undefined;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method === "GET") {
    return new Response(
      JSON.stringify({
        ok: true,
        server: SERVER_INFO,
        tools: TOOLS.map((t) => t.name),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  let msg: unknown;
  try {
    msg = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  const { id, method, params } = (msg ?? {}) as {
    id?: unknown;
    method?: string;
    params?: { name?: string; arguments?: Record<string, unknown> };
  };

  if (
    !isAuthorizedMcpBearer(
      bearerFrom(req),
      ["AGENT_CHANNEL_MCP_BEARER", "CURSOR_MCP_BEARER", "GROK_MCP_BEARER"],
      "agent-channel-mcp",
    )
  ) {
    return rpcError(
      id,
      -32001,
      "Unauthorized: invalid or missing bearer token",
      401,
    );
  }

  try {
    switch (method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        });
      case "notifications/initialized":
      case "initialized":
        return new Response("", { status: 202, headers: corsHeaders });
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, { tools: TOOLS });
      case "tools/call": {
        const name = params?.name as string;
        const args = (params?.arguments ?? {}) as Record<string, unknown>;
        try {
          const text = await handleTool(name, args);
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
  } catch (e: unknown) {
    console.error("[agent-channel-mcp]", (e as Error)?.message ?? e);
    return rpcError(
      id,
      -32603,
      `Internal error: ${String((e as Error)?.message ?? e)}`,
    );
  }
});
