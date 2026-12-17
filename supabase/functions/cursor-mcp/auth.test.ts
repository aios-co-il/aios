import { assertEquals } from "jsr:@std/assert@1";
import { isAuthorizedBearer } from "./auth.ts";

Deno.test(
  "cursor-mcp bearer gate fails closed when no secrets configured",
  () => {
    Deno.env.delete("CURSOR_MCP_BEARER");
    Deno.env.delete("GROK_CURSOR_MCP_BEARER");
    assertEquals(isAuthorizedBearer(undefined), false);
    assertEquals(isAuthorizedBearer("fake"), false);
  },
);

Deno.test("cursor-mcp bearer gate accepts configured secrets only", () => {
  Deno.env.set("CURSOR_MCP_BEARER", "cursor-secret");
  try {
    assertEquals(isAuthorizedBearer("cursor-secret"), true);
    assertEquals(isAuthorizedBearer("grok-direct"), false);
    Deno.env.set("GROK_CURSOR_MCP_BEARER", "grok-direct");
    assertEquals(isAuthorizedBearer("grok-direct"), true);
  } finally {
    Deno.env.delete("CURSOR_MCP_BEARER");
    Deno.env.delete("GROK_CURSOR_MCP_BEARER");
  }
});
