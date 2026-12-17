import { readClaudeRequest } from "./requestBody.ts";
import { errorMessageOr } from "../_shared/errors/error-value.ts";
import { PROTOCOL_VERSION, SERVER_INFO, corsHeaders } from "./config.ts";
import { TOOLS } from "./tools/schemas.ts";
import { rpcError, rpcResult } from "./rpc.ts";
import { bearerFrom, hasMcpBearer, resolveContext } from "./auth.ts";
import { handleToolCall } from "./tools/handlers.ts";

/** Answers one MCP request: health GET, bearer check, then JSON-RPC. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Lightweight health check / friendly GET.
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

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  const { id, method, params } = readClaudeRequest(raw);

  // Shared-secret gate, fails closed: every caller must present
  // CLAUDE_MCP_BEARER (Carmen's MCP client forwards the connection's bearer
  // token). With the secret unset nobody gets in.
  if (!hasMcpBearer(bearerFrom(req), Deno.env.get("CLAUDE_MCP_BEARER"))) {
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
        // Notification — no response body expected.
        return new Response("", { status: 202, headers: corsHeaders });

      case "ping":
        return rpcResult(id, {});

      case "tools/list":
        return rpcResult(id, { tools: TOOLS });

      case "tools/call": {
        const name = params.name;
        const args = params.arguments;
        try {
          const ctx = await resolveContext(bearerFrom(req));
          const text = await handleToolCall(name, args, ctx);
          return rpcResult(id, { content: [{ type: "text", text }] });
        } catch (e) {
          // Surface tool failures as an MCP tool error so the agent sees them.
          return rpcResult(id, {
            content: [
              { type: "text", text: `❌ ${String(errorMessageOr(e))}` },
            ],
            isError: true,
          });
        }
      }

      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    console.error("[claude-mcp]", errorMessageOr(e));
    return rpcError(id, -32603, `Internal error: ${String(errorMessageOr(e))}`);
  }
}
