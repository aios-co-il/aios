import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  loadMcpTools,
  MCP_TOOLS_FRESH_MS,
  storedToolsAreFresh,
} from "./mcp-tools.ts";

const NOW = Date.parse("2026-11-07T21:00:00Z");
const tools = [{ name: "list_clients" }];

Deno.test("a recent stored tool list is used without a live tools/list", () => {
  // Before AIO-509 every Carmen message asked each MCP server for its tools, one by one.
  const updated_at = new Date(NOW - 60_000).toISOString();
  assertEquals(
    storedToolsAreFresh({ available_tools: tools, updated_at }, NOW),
    true,
  );
});

Deno.test("an old, empty or undated stored list is asked for again", () => {
  const old = new Date(NOW - MCP_TOOLS_FRESH_MS - 1).toISOString();
  assertEquals(
    storedToolsAreFresh({ available_tools: tools, updated_at: old }, NOW),
    false,
  );
  assertEquals(
    storedToolsAreFresh(
      { available_tools: [], updated_at: new Date(NOW).toISOString() },
      NOW,
    ),
    false,
  );
  assertEquals(
    storedToolsAreFresh({ available_tools: tools, updated_at: null }, NOW),
    false,
  );
});

Deno.test("a recent failed listing is not asked again on every message", () => {
  // A broken server (carmen-admin-mcp answering 401) used to cost a live tools/list, a bearer
  // resync and a retry on every Carmen message, about two seconds before her first token.
  const updated_at = new Date(NOW - 60_000).toISOString();
  assertEquals(
    storedToolsAreFresh(
      { available_tools: [], updated_at, last_error: "tools/list: 401" },
      NOW,
    ),
    true,
  );
  const old = new Date(NOW - MCP_TOOLS_FRESH_MS - 1).toISOString();
  assertEquals(
    storedToolsAreFresh(
      { available_tools: [], updated_at: old, last_error: "tools/list: 401" },
      NOW,
    ),
    false,
  );
});

Deno.test(
  "loadMcpTools records a failed listing and skips it next time",
  async () => {
    const row: Record<string, unknown> = {
      id: "conn-1",
      name: "broken",
      url: "https://mcp.test/broken",
      state: "ready",
      oauth_tokens: null,
      available_tools: [],
      updated_at: null,
      last_error: null,
    };
    const db = {
      from: () => {
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => chain,
          is: () => chain,
          or: () => chain,
          update: (patch: Record<string, unknown>) => {
            Object.assign(row, patch);
            return {
              eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
            };
          },
          then: (resolve: (value: unknown) => unknown) =>
            resolve({ data: [{ ...row }], error: null }),
        };
        return chain;
      },
    };
    let listings = 0;
    const realFetch = globalThis.fetch;
    globalThis.fetch = (() => {
      listings += 1;
      return Promise.resolve(new Response("down", { status: 500 }));
    }) as typeof fetch;
    try {
      await loadMcpTools(db, "tenant");
      assertEquals(listings, 1);
      assert(String(row.last_error).startsWith("tools/list"));
      await loadMcpTools(db, "tenant");
      assertEquals(listings, 1);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);
