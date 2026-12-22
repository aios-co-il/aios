import { assertEquals } from "jsr:@std/assert@1";
import { chatTarget, defaultTarget, focusedRoute } from "./focus.ts";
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

  await t.step(
    "Carmen's or Lilo's name, by text or voice, takes the message",
    () => {
      for (const text of [
        "כרמן, מה המצב",
        "קרמן, מה המצב",
        "היי כרמן מה יש לי",
        "לילו, מה המצב",
        "היי לילו מה יש לי",
        "🎤 לילו תזכירי לי",
        "🎤 מיני מי תזכירי לי",
      ]) {
        assertEquals(focusedRoute(text, [CTO], focus(5), NOW), null);
      }
    },
  );

  await t.step("30 quiet minutes, a removed route or no project end it", () => {
    assertEquals(focusedRoute("ומה עם זה?", [CTO], focus(31), NOW), null);
    assertEquals(focusedRoute("ומה עם זה?", [], focus(5), NOW), null);
    assertEquals(focusedRoute("ומה עם זה?", [CTO], null, NOW), null);
  });
});

const LILO = { ...CTO, id: "route-lilo", label: "לילו", is_default: true };

Deno.test("defaultTarget", async (t) => {
  await t.step("a message with no project goes to the default route", () => {
    const target = defaultTarget(" מה יש לי היום? ", [CTO, LILO], true);

    assertEquals(target, {
      route: LILO,
      content: "מה יש לי היום?",
      byDefault: true,
    });
  });

  await t.step(
    "Carmen's name, an empty message or no default stay with Carmen",
    () => {
      assertEquals(defaultTarget("כרמן, מה המצב", [LILO], true), null);
      assertEquals(defaultTarget("", [LILO], false), null);
      assertEquals(defaultTarget("מה יש לי היום?", [CTO], true), null);
    },
  );

  await t.step("two owners' defaults for one sender: neither takes it", () => {
    const other = { ...LILO, id: "route-other", owner_user_id: "ana" };

    assertEquals(defaultTarget("מה יש לי היום?", [LILO, other], true), null);
  });
});

Deno.test(
  "chatTarget sends what is left to the default only when asked",
  async () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      delete: () => chain,
      upsert: () => Promise.resolve({ error: null }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
    };
    const sb = { from: () => chain } as unknown as Parameters<
      typeof chatTarget
    >[0];
    const args = {
      tenantId: "tenant",
      chatKey: "whatsapp:972521234567",
      message: "מה יש לי היום?",
      routes: [CTO, LILO],
    };

    const withDefault = await chatTarget(sb, { ...args, useDefault: true });
    const withoutDefault = await chatTarget(sb, args);
    const named = await chatTarget(sb, {
      ...args,
      message: "CTO מה עם ה-PR?",
      useDefault: true,
    });

    assertEquals(withDefault?.route.id, LILO.id);
    assertEquals(withDefault?.byDefault, true);
    assertEquals(withoutDefault, null);
    assertEquals(named?.route.id, CTO.id);
    assertEquals(named?.byDefault, undefined);
  },
);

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

Deno.test(
  "chatTarget leaves a direct command to its channel and keeps the chat's project",
  async () => {
    const writes: Array<string> = [];
    const chain = {
      select: () => chain,
      eq: () => chain,
      update: () => (writes.push("update"), chain),
      delete: () => (writes.push("delete"), chain),
      upsert: () => (writes.push("upsert"), Promise.resolve({ error: null })),
      maybeSingle: () => Promise.resolve({ data: focus(5), error: null }),
    };
    const sb = { from: () => chain } as unknown as Parameters<
      typeof chatTarget
    >[0];

    for (const message of ["קרסר שומע?", "claude: מה המצב", "קלוד תבדוק"]) {
      const target = await chatTarget(sb, {
        tenantId: "tenant",
        chatKey: "whatsapp:972521234567",
        message,
        routes: [CTO, LILO],
        useDefault: true,
      });
      assertEquals(target, null);
    }
    assertEquals(writes, []);
  },
);
