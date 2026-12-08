import { assertEquals } from "jsr:@std/assert@1";
import {
  bearerFromHeader,
  isAllowedReadTool,
  isPaMemoryTool,
  parseMemoryWrite,
  sha256Hex,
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
  assertEquals(isPaMemoryTool("pa_memory_read"), true);
  assertEquals(isPaMemoryTool("pa_memory_delete"), false);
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
