import { assertEquals } from "jsr:@std/assert@1";
import {
  containedOAuthClient,
  bearerFromHeader,
  isAllowedReadTool,
  isPaMemoryTool,
  isStaticToken,
  isToolInScope,
  jwtClaim,
  paMemoryToolDefs,
  parseMemoryWrite,
  scopeForKeySource,
  sha256Hex,
  tokenScope,
} from "./policy.ts";

Deno.test("only the read-only allowlist is callable", () => {
  assertEquals(isAllowedReadTool("list_leads"), true);
  for (const blocked of [
    "send_whatsapp_message",
    "delete_lead",
    "update_lead",
    "create_task",
    "approve_queue_item",
    "",
  ]) {
    assertEquals(isAllowedReadTool(blocked), false);
  }
});

Deno.test("memory tools are recognised", () => {
  assertEquals(isPaMemoryTool("pa_memory_read", "write"), true);
  assertEquals(isPaMemoryTool("pa_memory_delete", "write"), false);
});

Deno.test("bearer parsing and hashing", async () => {
  assertEquals(bearerFromHeader("Bearer  abc "), "abc");
  assertEquals(bearerFromHeader(null), "");
  assertEquals(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

Deno.test("memory writes validate key and size", () => {
  assertEquals(parseMemoryWrite({ key: "preferences", content: "x" }), {
    key: "preferences",
    content: "x",
  });
  assertEquals(
    "error" in parseMemoryWrite({ key: "Bad Key", content: "x" }),
    true,
  );
  assertEquals(
    "error" in parseMemoryWrite({ key: "k", content: "x".repeat(16385) }),
    true,
  );
});

Deno.test(
  "a read token keeps the allowlist; a write token takes run-ai-agent's pool",
  () => {
    assertEquals(isToolInScope("list_leads", "read"), true);
    assertEquals(isToolInScope("create_task", "read"), false);
    assertEquals(isToolInScope("send_message", "read"), false);
    assertEquals(isToolInScope("create_task", "write"), true);
    assertEquals(isToolInScope("ring_phone_reminder", "read"), false);
    assertEquals(isToolInScope("ring_phone_reminder", "write"), true);
    assertEquals(isToolInScope("run_on_phone", "read"), false);
    assertEquals(isToolInScope("run_on_phone", "write"), true);
  },
);

Deno.test("an unknown or missing scope is read", () => {
  assertEquals(tokenScope("write"), "write");
  assertEquals(tokenScope("read"), "read");
  assertEquals(tokenScope("admin"), "read");
  assertEquals(tokenScope(undefined), "read");
});

Deno.test("only a write token may write PA memory", () => {
  assertEquals(isPaMemoryTool("pa_memory_read", "read"), true);
  assertEquals(isPaMemoryTool("pa_memory_write", "read"), false);
  assertEquals(isPaMemoryTool("pa_memory_write", "write"), true);
  assertEquals(
    paMemoryToolDefs("read").map((t) => t.name),
    ["pa_memory_read"],
  );
  assertEquals(
    paMemoryToolDefs("write").map((t) => t.name),
    ["pa_memory_read", "pa_memory_write"],
  );
});

Deno.test("a key in the URL is never more than read", () => {
  assertEquals(scopeForKeySource("write", true), "read");
  assertEquals(scopeForKeySource("write", false), "write");
  assertEquals(scopeForKeySource("read", false), "read");
});

Deno.test("AIOS tokens are told apart from OAuth tokens", () => {
  assertEquals(isStaticToken("aiosc_abc"), true);
  assertEquals(isStaticToken("eyJhbGciOi.x.y"), false);
});

Deno.test("jwtClaim reads a string claim and refuses junk", () => {
  const payload = btoa(JSON.stringify({ client_id: "c-1", n: 3 }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const token = `h.${payload}.s`;
  assertEquals(jwtClaim(token, "client_id"), "c-1");
  assertEquals(jwtClaim(token, "n"), null);
  assertEquals(jwtClaim(token, "missing"), null);
  assertEquals(jwtClaim("not-a-jwt", "client_id"), null);
  assertEquals(jwtClaim("h.%%%.s", "client_id"), null);
});

function jwt(claims: Record<string, string>): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `h.${payload}.s`;
}

Deno.test(
  "only an OAuth token with the hook's role counts as contained",
  () => {
    assertEquals(
      containedOAuthClient(
        jwt({ client_id: "c-1", role: "claude_oauth_no_db" }),
      ),
      "c-1",
    );
    assertEquals(
      containedOAuthClient(jwt({ client_id: "c-1", role: "authenticated" })),
      null,
    );
    assertEquals(
      containedOAuthClient(jwt({ role: "claude_oauth_no_db" })),
      null,
    );
    assertEquals(containedOAuthClient(jwt({ role: "authenticated" })), null);
  },
);
