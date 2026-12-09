import { assertEquals } from "jsr:@std/assert@1";
import { chatTarget, focusedRoute } from "./focus.ts";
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

Deno.test(
  "a follow-up does not bring back a focus Carmen ended meanwhile",
  async () => {
    // The chat's row; a message for Carmen deletes it right after the follow-up reads it.
    let row: { route_id: string; updated_at: string } | null = {
      route_id: CTO.id,
      updated_at: new Date().toISOString(),
    };
    const chain = {
      select: () => chain,
      eq: () => chain,
      in: () => Promise.resolve({ error: null }),
      update: () => chain,
      upsert: (value: { route_id: string; updated_at: string }) => {
        row = value;
        return Promise.resolve({ error: null });
      },
      maybeSingle: () => {
        const read = row;
        row = null;
        return Promise.resolve({ data: read, error: null });
      },
    };
    const sb = { from: () => chain } as unknown as Parameters<
      typeof chatTarget
    >[0];
    const target = await chatTarget(sb, {
      tenantId: "tenant",
      chatKey: "whatsapp:972521234567",
      message: "ומה עם ה-PR?",
      routes: [CTO],
    });
    assertEquals(target?.route.id, CTO.id);
    assertEquals(row, null);
  },
);
