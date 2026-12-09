import { assertEquals } from "jsr:@std/assert@1";
import { focusedRoute } from "./focus.ts";
import { conversationChatKey, whatsAppChatKey } from "./focus-store.ts";
import { CTO } from "./private.test-fixture.ts";

const NOW = new Date("2026-12-09T08:00:00Z");

/** The chat's project, set [minutes] ago. */
function focus(minutes: number) {
  return {
    route_id: CTO.id,
    updated_at: new Date(NOW.getTime() - minutes * 60_000).toISOString(),
  };
}

Deno.test("focusedRoute", async (t) => {
  await t.step("a message without a name stays with the chat's project", () => {
    assertEquals(focusedRoute("ומה עם זה?", [CTO], focus(5), NOW)?.id, CTO.id);
  });

  await t.step("Carmen's name, by text or voice, takes the message", () => {
    for (const text of [
      "כרמן, מה המצב",
      "היי כרמן מה יש לי",
      "🎤 מיני מי תזכירי לי",
    ]) {
      assertEquals(focusedRoute(text, [CTO], focus(5), NOW), null);
    }
  });

  await t.step("30 quiet minutes, a removed route or no project end it", () => {
    assertEquals(focusedRoute("ומה עם זה?", [CTO], focus(31), NOW), null);
    assertEquals(focusedRoute("ומה עם זה?", [], focus(5), NOW), null);
    assertEquals(focusedRoute("ומה עם זה?", [CTO], null, NOW), null);
  });
});

Deno.test("chat keys", () => {
  assertEquals(whatsAppChatKey("052-123-4567"), "whatsapp:972521234567");
  assertEquals(whatsAppChatKey(null), null);
  assertEquals(conversationChatKey("abc"), "conversation:abc");
  assertEquals(conversationChatKey(null), null);
});
