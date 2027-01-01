import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { CHAT } from "../handler.test-fixture.ts";
import { withheldFromGroup } from "./check.ts";
import { fakeGroupDb, GROUP_CHAT, REQUEST } from "./group-db.test-fixture.ts";
import { tellOwnerWithheld } from "./withheld.ts";

const DAY = new Date("2027-01-01T10:00:00Z");
const NIGHT = new Date("2027-01-01T20:00:00Z");

Deno.test("withheldFromGroup", async (t) => {
  const body = { content: "תיקנתי", files: [] };

  await t.step("keeps the answer back when any read fails", async () => {
    for (const table of [
      "claude_group_requests",
      "whatsapp_groups",
      "chat_messages",
      "clients",
      "carmen_shared_memory",
    ]) {
      const { sb } = fakeGroupDb(table);
      assertEquals(
        await withheldFromGroup(sb, REQUEST, body, () => Promise.resolve(true)),
        "unchecked",
        table,
      );
    }
  });

  await t.step(
    "keeps it back when the chat is not the request's group",
    async () => {
      const other = {
        ...REQUEST,
        reply_whatsapp: { ...GROUP_CHAT, chat_id: "1@g.us" },
      };
      assertEquals(
        await withheldFromGroup(fakeGroupDb().sb, other, body, () =>
          Promise.resolve(true),
        ),
        "unchecked",
      );
    },
  );

  await t.step(
    "reads only the request's org and its owner's memory",
    async () => {
      const { sb, filters } = fakeGroupDb();
      await withheldFromGroup(sb, REQUEST, body, () => Promise.resolve(true));
      for (const table of [
        "claude_group_requests",
        "whatsapp_groups",
        "chat_messages",
        "clients",
        "carmen_shared_memory",
      ]) {
        assertEquals(
          filters.includes(`${table}.tenant_id=tenant`),
          true,
          table,
        );
      }
      assertEquals(
        filters.includes("carmen_shared_memory.user_id=owner"),
        true,
      );
    },
  );
});

Deno.test("tellOwnerWithheld", async (t) => {
  /** Tells the owner at this time; returns the private sends and the saved notes. */
  async function tell(now: Date) {
    const { sb, inserts } = fakeGroupDb();
    const sends: Array<{ chat: string; text: string }> = [];
    await tellOwnerWithheld(
      sb,
      (_sb, target, text) => {
        sends.push({ chat: target.chat_id, text });
        return Promise.resolve(true);
      },
      REQUEST,
      "התשובה",
      "client",
      now,
    );
    return { sends, notes: inserts.length };
  }

  await t.step("writes to the owner's private chat by day", async () => {
    const { sends, notes } = await tell(DAY);
    assertEquals(
      sends.map((s) => s.chat),
      [CHAT.chat_id],
    );
    assertStringIncludes(sends[0].text, "התשובה");
    assertEquals(notes, 1);
  });

  await t.step("only saves the note at night", async () => {
    const { sends, notes } = await tell(NIGHT);
    assertEquals([sends.length, notes], [0, 1]);
  });
});
