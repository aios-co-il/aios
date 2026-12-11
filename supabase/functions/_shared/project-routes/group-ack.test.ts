import { assertEquals } from "jsr:@std/assert@1";
import { ackGroupMessage, groupAckText, isAckHour } from "./group-ack.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { DbClient } from "../supabase-clients.ts";

const TARGET: CarmenWaNotify = {
  surface: "whatsapp",
  tenant_id: "tenant",
  automation_id: "automation",
  connection_user_id: "line-owner",
  chat_id: "120363000000000001@g.us",
  phone_number: "972521234567",
  is_group: true,
};

const ROUTE = { label: "CTO", emoji: "🛠️" };

/** 09:30 and 22:30 Israel time on 11.12 (UTC+2). */
const MORNING = new Date("2026-12-11T07:30:00Z");
const NIGHT = new Date("2026-12-11T20:30:00Z");

/** A database whose receipt claim answers with `code`, recording each claim. */
function claimDb(code: string | null) {
  const claims: Array<Record<string, unknown>> = [];
  const sb = {
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        claims.push(row);
        return Promise.resolve({
          error: code ? { code, message: code } : null,
        });
      },
    }),
  } as unknown as DbClient;
  return { sb, claims };
}

/** A sender that records the texts it was given. */
function recorder() {
  const texts: Array<string> = [];
  function send(_sb: DbClient, _target: CarmenWaNotify, text: string) {
    texts.push(text);
    return Promise.resolve(true);
  }
  return { send, texts };
}

Deno.test(
  "isAckHour keeps receipts between 07:00 and 21:00 Israel time",
  () => {
    assertEquals(isAckHour(MORNING), true);
    assertEquals(isAckHour(NIGHT), false);
    assertEquals(isAckHour(new Date("2026-12-11T04:59:00Z")), false);
    assertEquals(isAckHour(new Date("2026-12-11T05:00:00Z")), true);
    assertEquals(isAckHour(new Date("2026-12-11T18:59:00Z")), true);
    assertEquals(isAckHour(new Date("2026-07-11T18:00:00Z")), false);
  },
);

Deno.test("groupAckText speaks under the project's header", () => {
  assertEquals(groupAckText(ROUTE), "🛠️ *CTO*\n👀 קיבלתי, בודק ואחזור כאן.");
  assertEquals(
    groupAckText({ label: "CTO", emoji: null }),
    "*CTO*\n👀 קיבלתי, בודק ואחזור כאן.",
  );
});

Deno.test("ackGroupMessage", async (t) => {
  await t.step("sends one receipt and claims the group's window", async () => {
    const { sb, claims } = claimDb(null);
    const { send, texts } = recorder();
    await ackGroupMessage(sb, ROUTE, TARGET, MORNING, send);
    assertEquals(texts, [groupAckText(ROUTE)]);
    assertEquals(claims.length, 1);
    assertEquals(claims[0].tenant_id, "tenant");
  });

  await t.step(
    "stays quiet when the window already has a receipt",
    async () => {
      const { sb } = claimDb("23505");
      const { send, texts } = recorder();
      await ackGroupMessage(sb, ROUTE, TARGET, MORNING, send);
      assertEquals(texts, []);
    },
  );

  await t.step("stays quiet at night without claiming", async () => {
    const { sb, claims } = claimDb(null);
    const { send, texts } = recorder();
    await ackGroupMessage(sb, ROUTE, TARGET, NIGHT, send);
    assertEquals(texts, []);
    assertEquals(claims, []);
  });

  await t.step("still sends when the claim itself fails", async () => {
    const { sb } = claimDb("XX000");
    const { send, texts } = recorder();
    await ackGroupMessage(sb, ROUTE, TARGET, MORNING, send);
    assertEquals(texts.length, 1);
  });
});
