import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { readToolAction, readMcpResult } from "./tool-contracts.ts";

Deno.test("malformed stored tool actions do not abort reconstruction", () => {
  assertEquals(readToolAction(null), null);
  assertEquals(readToolAction({ tool_name: {} }), null);
  assertEquals(
    readToolAction({ tool_name: "search", tool_input: { query: "hello" } }),
    { tool_name: "search", tool_input: { query: "hello" } },
  );
});

Deno.test("MCP null results preserve the legacy envelope fallback", () => {
  const envelope = { jsonrpc: "2.0", id: 1, result: null };

  assertEquals(readMcpResult(envelope), envelope);
  assertThrows(() => readMcpResult(null));
});
