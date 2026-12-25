// JSON-RPC responses and CORS headers of claude-byo-mcp.
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
};

export const SERVER_INFO = { name: "claude-byo-mcp", version: "1.0.0" };

const MAX_RESULT = 60_000;

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function rpcResult(id: unknown, result: unknown): Response {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, result });
}

export function rpcError(
  id: unknown,
  code: number,
  message: string,
  httpStatus = 200,
): Response {
  return jsonResponse(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    httpStatus,
  );
}

/** One text block as an MCP tool result. */
export function toolText(
  id: unknown,
  text: string,
  isError: boolean,
): Response {
  return rpcResult(id, { content: [{ type: "text", text }], isError });
}

/** What a tool answered: its picture for Claude to see, else its JSON. */
export function toolResult(id: unknown, result: unknown): Response {
  const { error, picture } = (result ?? {}) as {
    error?: unknown;
    picture?: { data: string; mimeType: string };
  };
  if (picture?.data) {
    const content = [{ type: "image", ...picture }];
    return rpcResult(id, { content, isError: false });
  }
  const text = JSON.stringify(result).slice(0, MAX_RESULT);
  return toolText(id, text, Boolean(error));
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
