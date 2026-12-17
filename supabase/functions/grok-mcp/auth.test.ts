import { assertEquals } from "jsr:@std/assert@1";
import { isAuthorizedBearer } from "./auth.ts";

Deno.test(
  "grok-mcp bearer gate fails closed when no secrets configured",
  () => {
    Deno.env.delete("GROK_MCP_BEARER");
    Deno.env.delete("CURSOR_MCP_BEARER");
    assertEquals(isAuthorizedBearer(undefined), false);
    assertEquals(isAuthorizedBearer("fake"), false);
  },
);

Deno.test("grok-mcp bearer gate accepts grok or cursor fallback secret", () => {
  Deno.env.set("GROK_MCP_BEARER", "grok-secret");
  try {
    assertEquals(isAuthorizedBearer("grok-secret"), true);
    assertEquals(isAuthorizedBearer("wrong"), false);
  } finally {
    Deno.env.delete("GROK_MCP_BEARER");
  }
  Deno.env.set("CURSOR_MCP_BEARER", "cursor-fallback");
  try {
    assertEquals(isAuthorizedBearer("cursor-fallback"), true);
  } finally {
    Deno.env.delete("CURSOR_MCP_BEARER");
  }
});
