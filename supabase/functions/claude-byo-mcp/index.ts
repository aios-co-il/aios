// claude-byo-mcp — AIOS data for a client's own Claude (AIOS × Claude, BYO Claude).
//
// URL: …/functions/v1/claude-byo-mcp/mcp   (Streamable HTTP; plain JSON-RPC on the root)
// Auth (./auth.ts): an OAuth sign-in through AIOS (claude.ai connectors), or an AIOS token
// (claude_mcp_token_issue) in the Authorization header or ?key= (read only in a URL). Either
// way the org and user come from AIOS, never from the request, and access stops when the org's
// claude_byo_enabled switch is off, the grant or token is revoked, or the user left the org.
//
// Tools: Carmen's tools run through run-ai-agent (direct_tool) as the token's user. A 'read'
// token gets a read-only allowlist; a 'write' token gets the user's whole direct pool, where
// run-ai-agent applies their role, drops blocked tools and queues sends, deletes, access and
// money changes in the org's approval queue (_shared/carmen-direct-tools.mjs), except the sends
// an owner let run at once (run-ai-agent/direct-tools/own-claude-send.ts). Plus pa_memory_read /
// pa_memory_write on tenant_pa_memory for the token's org and user (pa_memory_write needs a write
// token): each member's Claude keeps its own notes, which later sessions read, so treat memory as
// untrusted input. See ./policy.ts. And
// whatsapp_reply for any scope: it answers only the WhatsApp chat that fired the session, gated
// by that request's one-time key (./whatsapp-reply.ts). my_thread_read and my_thread_log, for any
// scope, reach only the caller's own conversation (./thread-tools.ts). A file reference in any tool's `files`
// becomes a link first, and only for a file of the caller's own (./file-tools.ts).
import {
  handleStreamableMcpRequest,
  isStreamableMcpPath,
  wantsStreamableHttp,
  type McpRpcMessage,
} from "../_shared/mcp-streamable-http.ts";
import {
  AUTH_CHALLENGE,
  protectedResourceMetadata,
  RESOURCE_METADATA_PATH,
  resolveCaller,
} from "./auth.ts";
import { isPaMemoryTool, isToolInScope } from "./policy.ts";
import {
  corsHeaders,
  errorMessage,
  jsonResponse,
  rpcError,
  rpcResult,
  toolResult,
  toolText,
} from "../_shared/mcp-rpc.ts";
import { type Ctx, listTools, memoryTool, runDirect } from "./store.ts";
import { REPLY_TOOL_DEFS, replyHandler } from "./reply-tools.ts";
import { withFileLinks } from "../_shared/claude-byo/own-files.ts";
import { projectFileStore } from "../_shared/project-routes/files.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

const SERVER_INFO = { name: "claude-byo-mcp", version: "1.0.0" };
const PROTOCOL_VERSION = "2024-11-05";

type RpcParams = {
  protocolVersion?: unknown;
  name?: unknown;
  arguments?: unknown;
};

async function callTool(
  id: unknown,
  params: RpcParams,
  ctx: Ctx,
): Promise<Response> {
  const name = String(params.name || "");
  try {
    const args = await withFileLinks(
      () => projectFileStore(serviceClient()),
      ctx,
      (params.arguments ?? {}) as Record<string, unknown>,
    );
    let result: unknown;
    const reply = replyHandler(name);
    if (reply) {
      result = await reply(ctx, args);
    } else if (isPaMemoryTool(name, ctx.scope)) {
      result = await memoryTool(ctx, name, args);
    } else if (isToolInScope(name, ctx.scope)) {
      result =
        (await runDirect(ctx, { action: "call", name, args })).result ?? null;
    } else {
      console.warn(`[claude-byo-mcp] refused tool ${name}`);
      return toolText(id, `❌ Tool not available: ${name}`, true);
    }
    return toolResult(id, result);
  } catch (e) {
    console.error(`[claude-byo-mcp] tool ${name} failed`, errorMessage(e));
    return toolText(id, `❌ ${errorMessage(e)}`, true);
  }
}

async function handleRpc(msg: McpRpcMessage, ctx: Ctx): Promise<Response> {
  const { id, method } = msg ?? {};
  const params = (msg?.params ?? {}) as RpcParams;
  try {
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
        return rpcResult(id, {
          tools: [...(await listTools(ctx)), ...REPLY_TOOL_DEFS],
        });
      case "tools/call":
        return await callTool(id, params, ctx);
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    console.error("[claude-byo-mcp]", errorMessage(e));
    return rpcError(id, -32603, `Internal error: ${errorMessage(e)}`);
  }
}

/** 401 with the challenge that starts an MCP client's OAuth sign-in. */
async function unauthorized(
  req: Request,
  streamable: boolean,
): Promise<Response> {
  console.warn("[claude-byo-mcp] unauthorized request");
  const res = streamable
    ? await handleStreamableMcpRequest(req, async (msg) =>
        rpcError(msg.id, -32001, "Unauthorized", 401),
      )
    : rpcError(null, -32001, "Unauthorized", 401);
  const headers = new Headers(res.headers);
  headers.set("WWW-Authenticate", AUTH_CHALLENGE);
  return new Response(res.body, { status: res.status, headers });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname.endsWith(RESOURCE_METADATA_PATH)) {
    return jsonResponse(protectedResourceMetadata());
  }
  const streamable =
    wantsStreamableHttp(req, url.pathname) || isStreamableMcpPath(url.pathname);
  const ctx = await resolveCaller(req, url);
  if (!ctx) {
    return unauthorized(req, streamable);
  }
  if (streamable) {
    return handleStreamableMcpRequest(req, (msg) => handleRpc(msg, ctx));
  }
  if (req.method === "GET") {
    const base = `${url.origin}${url.pathname.replace(/\/$/, "")}`;
    return jsonResponse({
      ok: true,
      server: SERVER_INFO,
      streamable_http: `${base}/mcp`,
    });
  }
  let msg: McpRpcMessage;
  try {
    msg = await req.json();
  } catch (e) {
    console.warn("[claude-byo-mcp] parse error", errorMessage(e));
    return rpcError(null, -32700, "Parse error");
  }
  return handleRpc(msg, ctx);
});
