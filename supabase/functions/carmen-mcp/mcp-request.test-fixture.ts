// Seeded requests for the carmen-mcp characterization test: transport
// (method, path, Accept, session), bearer header and JSON-RPC body.
import {
  pick,
  type Rand,
} from "../_shared/agent-channel/direct-worlds.test-fixture.ts";

export type McpRequest = {
  method: string;
  path: string;
  headers: Record<string, string>;
  raw?: string;
};

const PATHS = ["/carmen-mcp", "/carmen-mcp/mcp", "/carmen-mcp/mcp/", "/x/y"];
const ACCEPTS = [
  "",
  "application/json",
  "text/event-stream",
  "application/json, text/event-stream",
  "*/*",
];
const AUTHS = [
  "",
  "Bearer right-secret",
  "Bearer right-secret",
  "Bearer right-secret",
  "bearer   right-secret  ",
  "Bearer wrong",
  "Basic right-secret",
];

function history(r: Rand): unknown {
  const kind = Math.floor(r() * 5);
  if (kind === 0) {
    return undefined;
  }
  if (kind === 1) {
    return "not-a-list";
  }
  if (kind === 4) {
    return Array.from({ length: 40 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      content: `turn ${i}`,
    }));
  }
  const size = Math.floor(r() * 5);
  return Array.from({ length: size }, (_, i) =>
    pick(r, [
      { role: "user", content: `q${i}` },
      { role: "assistant", content: "a".repeat(r() < 0.1 ? 8100 : 3) },
      { role: "system", content: "s" },
      { role: "user", content: 7 },
      null,
    ]),
  );
}

function callArgs(r: Rand): unknown {
  if (r() < 0.08) {
    return undefined;
  }
  return {
    message: pick(r, ["מה המצב?", "", "   ", "x".repeat(32_010), "ping"]),
    context: pick(r, [undefined, "", " ctx line ", 5]),
    conversation_id: pick(r, [undefined, "", " conv-1 ", 42]),
    conversation_history: history(r),
  };
}

function rpcBody(r: Rand): string {
  const kind = Math.floor(r() * 12);
  if (kind === 0) {
    return pick(r, ["{bad", "null", "[]", '"text"']);
  }
  const id = pick(r, [1, "abc", null, undefined]);
  const method = pick(r, [
    "initialize",
    "notifications/initialized",
    "initialized",
    "ping",
    "tools/list",
    ...Array<string>(8).fill("tools/call"),
    "resources/list",
  ]);
  let params: unknown;
  if (method === "initialize") {
    params = pick(r, [undefined, {}, { protocolVersion: "2025-06-18" }]);
  } else if (method === "tools/call") {
    params = pick(r, [
      undefined,
      { name: "ask_carmen", arguments: callArgs(r) },
      { name: "ask_carmen", arguments: callArgs(r) },
      { name: "ask_carmen", arguments: callArgs(r) },
      { name: "other_tool", arguments: {} },
    ]);
  }
  return JSON.stringify({ jsonrpc: "2.0", id, method, params });
}

export function mcpRequest(r: Rand): McpRequest {
  const method = pick(r, [
    ...Array<string>(9).fill("POST"),
    "GET",
    "OPTIONS",
    "DELETE",
    "PUT",
  ]);
  const path = pick(r, PATHS);
  let accept = pick(r, ACCEPTS);
  if (method === "GET" && accept.includes("text/event-stream")) {
    // The SSE keep-alive stream holds timers open: left out on purpose.
    accept = "application/json";
  }
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (accept) {
    headers.accept = accept;
  }
  const auth = pick(r, AUTHS);
  if (auth) {
    headers.authorization = auth;
  }
  if (r() < 0.3) {
    headers["mcp-session-id"] = pick(r, ["sess-1", "  sess-2  "]);
  }
  const raw = method === "POST" || method === "PUT" ? rpcBody(r) : undefined;
  return { method, path, headers, raw };
}
