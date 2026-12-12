// Seeded worlds for the carmen-mcp characterization test: the secrets the
// function reads, Carmen's run-ai-agent answer and the dispatch log insert,
// with a fake fetch that records every outbound request.
import {
  pick,
  type Rand,
} from "../_shared/agent-channel/direct-worlds.test-fixture.ts";

export const MCP_KEYS = [
  "CARMEN_MCP_BEARER",
  "CARMEN_MCP_TENANT_ID",
  "CARMEN_MCP_USER_ID",
  "CLAUDE_DEFAULT_TENANT_ID",
  "CURSOR_DEFAULT_TENANT_ID",
];

export type McpWorld = {
  env: Record<string, string>;
  carmen: { status: number; body: string } | "throw";
  insert: number | "throw";
};

function carmenAnswer(r: Rand): McpWorld["carmen"] {
  if (r() < 0.05) {
    return "throw";
  }
  const status = pick(r, [200, 200, 200, 200, 500, 401]);
  const good = JSON.stringify({
    success: true,
    output: "בוצע",
    conversation_id: r() < 0.5 ? "conv-3" : null,
    tools_used: r() < 0.5 ? [] : ["kb_search"],
  });
  const body = pick(r, [
    good,
    good,
    good,
    good,
    JSON.stringify({
      success: true,
      output: " תשובה של כרמן ",
      conversation_id: "conv-9",
      tools_used: ["list_clients", 3],
    }),
    JSON.stringify({ success: true, output: "ok", tools_used: "x" }),
    JSON.stringify({ success: false, error: "boom" }),
    JSON.stringify({ success: false, output: "still" }),
    JSON.stringify({ success: true, output: "   " }),
    JSON.stringify({ message: "no access" }),
    JSON.stringify({ error: "denied" }),
    JSON.stringify({ error: "e".repeat(1200) }),
    "<html>gateway</html>",
    "",
  ]);
  return { status, body };
}

export function mcpWorld(r: Rand): McpWorld {
  const env: Record<string, string> = {};
  if (r() < 0.93) {
    env.CARMEN_MCP_BEARER = "right-secret";
  }
  const tenant = Math.floor(r() * 6);
  if (tenant === 0 || tenant === 3 || tenant === 5) {
    env.CARMEN_MCP_TENANT_ID = "t-mcp";
  }
  if (tenant === 1 || tenant === 3) {
    env.CLAUDE_DEFAULT_TENANT_ID = "t-claude";
  }
  if (tenant === 2) {
    env.CURSOR_DEFAULT_TENANT_ID = "t-cursor";
  }
  const user = pick(r, ["", " u-2 ", "u-3"]);
  if (user) {
    env.CARMEN_MCP_USER_ID = user;
  }
  return {
    env,
    carmen: carmenAnswer(r),
    insert: pick(r, [201, 201, 201, 400, "throw"]),
  };
}

async function bodyText(init?: RequestInit): Promise<string> {
  const b = init?.body;
  if (b == null) {
    return "";
  }
  return typeof b === "string" ? b : await new Response(b).text();
}

/** A fetch that answers from `world` and records each request into `log`. */
export function mcpFetch(world: McpWorld, log: Array<unknown>): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : null;
    const url = String(req ? req.url : input);
    const method = init?.method ?? req?.method ?? "GET";
    const headers = new Headers(init?.headers ?? req?.headers);
    const body = req && !init?.body ? await req.text() : await bodyText(init);
    log.push([
      "fetch",
      method,
      url,
      headers.get("authorization"),
      headers.get("apikey"),
      body,
    ]);
    if (url.endsWith("/functions/v1/run-ai-agent")) {
      if (world.carmen === "throw") {
        throw new TypeError("network down");
      }
      return new Response(world.carmen.body, { status: world.carmen.status });
    }
    if (url.includes("/rest/v1/carmen_mcp_dispatches")) {
      if (world.insert === "throw") {
        throw new TypeError("rest down");
      }
      return new Response(
        world.insert === 201 ? "" : JSON.stringify({ message: "bad row" }),
        {
          status: world.insert,
          headers: { "content-type": "application/json" },
        },
      );
    }
    return new Response("unexpected", { status: 599 });
  }) as typeof fetch;
}
