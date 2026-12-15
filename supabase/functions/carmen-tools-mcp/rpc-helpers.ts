export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

/** Wraps a JSON-RPC 2.0 success response with CORS headers. */
export function rpcResult(id: unknown, result: unknown): Response {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

/** Wraps a JSON-RPC 2.0 error response with CORS headers. */
export function rpcError(
  id: unknown,
  code: number,
  message: string,
  httpStatus = 200,
): Response {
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

/** Constant-time string comparison for bearer secrets. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (!a || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Extracts candidate bearer keys from the Authorization header and ?key= query param. */
export function presentedKeys(req: Request, url: URL): Array<string> {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  return [m?.[1]?.trim() || "", (url.searchParams.get("key") || "").trim()];
}
