import { assertEquals } from "jsr:@std/assert@1";
import { isAuthorizedMcpBearer } from "./mcp-bearer-gate.ts";

const KEY = "TEST_MCP_BEARER_GATE_SECRET";

Deno.test("isAuthorizedMcpBearer fails closed when secret unset", () => {
  Deno.env.delete(KEY);
  assertEquals(isAuthorizedMcpBearer(undefined, [KEY], "test-mcp"), false);
  assertEquals(isAuthorizedMcpBearer("any", [KEY], "test-mcp"), false);
});

Deno.test("isAuthorizedMcpBearer rejects wrong token and accepts match", () => {
  Deno.env.set(KEY, "good-secret");
  try {
    assertEquals(isAuthorizedMcpBearer("good-secret", [KEY], "test-mcp"), true);
    assertEquals(isAuthorizedMcpBearer("bad-secret", [KEY], "test-mcp"), false);
    assertEquals(isAuthorizedMcpBearer(undefined, [KEY], "test-mcp"), false);
  } finally {
    Deno.env.delete(KEY);
  }
});
