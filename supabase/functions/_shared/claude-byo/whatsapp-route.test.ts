import { assert, assertEquals } from "jsr:@std/assert@1";
import { inbound } from "../project-routes/private.test-fixture.ts";
import {
  routeOrgClaudeOrDirect,
  routeToTenantClaude,
} from "./whatsapp-route.ts";
import {
  ago,
  fakeDb,
  type LastRequest,
  message,
} from "./whatsapp-route.test-fixture.ts";

const RECENT: LastRequest = {
  route_id: "r1",
  created_at: ago(50),
  replied_at: ago(10),
  follow_up_ended_at: null,
};

Deno.test("routeToTenantClaude follow-ups", async (t) => {
  await t.step("follow without the wake word for 30 minutes", async () => {
    const { db, fired, filters } = fakeDb({ last: RECENT });
    const outcome = await routeToTenantClaude(db, message("ומה עם מחר?"));
    assert(outcome.matched);
    assertEquals(fired, ["ומה עם מחר?"]);
    for (const filter of [
      "tenant_id=org",
      "integration_id=line",
      "chat_phone=972501234567",
    ]) {
      assert(filters.includes(`tenant_claude_requests.${filter}`), filter);
    }
  });

  await t.step("end after 30 quiet minutes or once ended", async () => {
    for (const last of [
      { ...RECENT, replied_at: ago(31) },
      { ...RECENT, follow_up_ended_at: ago(1) },
      { ...RECENT, route_id: "switched-off" },
      undefined,
    ]) {
      const { db, fired } = fakeDb({ last });
      const outcome = await routeToTenantClaude(db, message("ומה עם מחר?"));
      assertEquals(outcome, { matched: false });
      assertEquals(fired, []);
    }
  });

  await t.step("naming Carmen returns the chat to her", async () => {
    const { db, fired, updates } = fakeDb({ last: RECENT });
    const outcome = await routeToTenantClaude(db, message("כרמן, מה השעה?"));
    assertEquals(outcome, { matched: false });
    assertEquals(fired, []);
    assertEquals(updates.length, 1);
  });

  await t.step("leave approvals and other phones alone", async () => {
    for (const other of [
      message("כן 0518"),
      { ...message("ומה עם מחר?"), senderPhone: "972509999999" },
      { ...message("ומה עם מחר?"), outgoing: true },
    ]) {
      const { db, fired } = fakeDb({ last: RECENT });
      const outcome = await routeToTenantClaude(db, other);
      assertEquals(outcome, { matched: false });
      assertEquals(fired, []);
    }
  });
});

Deno.test("a routine connected to one line answers only there", async () => {
  for (const text of ["קלוד מה איתו?", "ומה עם מחר?"]) {
    const own = fakeDb({ line: "line", last: RECENT });
    assert((await routeToTenantClaude(own.db, message(text))).matched, text);

    const other = fakeDb({ line: "other-line", last: RECENT });
    const outcome = await routeToTenantClaude(other.db, message(text));
    assertEquals(outcome, { matched: false }, text);
    assertEquals(other.fired, []);
  }
});

Deno.test("routeToTenantClaude fires the chat's recent messages", async (t) => {
  /** One stored message of the chat. */
  function stored(direction: string, message_text: string, minutes: number) {
    const id = `${direction}-${minutes}`;
    return {
      id,
      direction,
      message_text,
      send_kind: null,
      created_at: ago(minutes),
    };
  }

  await t.step("before the new one, without repeating it", async () => {
    const { db, fired, filters } = fakeDb({
      chat: [
        stored("inbound", "קלוד מה איתו?", 0),
        stored("outbound", "דני ביקש הצעה", 4),
        stored("inbound", "קלוד מי התקשר?", 5),
      ],
    });
    await routeToTenantClaude(db, message("קלוד מה איתו?"));
    assertEquals(
      fired[0],
      "ההודעות הקודמות בשיחה, לרקע בלבד:\nהמשתמש: קלוד מי התקשר?\nכרמן: דני ביקש הצעה\n\n" +
        "ההודעה החדשה, לענות עליה:\nמה איתו?",
    );
    assert(filters.includes("chat_messages.tenant_id=org"));
    assert(filters.includes("chat_messages.integration_id=line"));
    assert(filters.includes("chat_messages.group_id=null"));
  });

  await t.step("fires the message alone when they are unread", async () => {
    const { db, fired } = fakeDb({ chatError: "timeout" });
    await routeToTenantClaude(db, message("🎤 קלוד מה איתו?"));
    assertEquals(fired, ["(תמלול של הודעה קולית) מה איתו?"]);
  });
});

Deno.test(
  "routeToTenantClaude puts 👀 only on what it takes, even if it fails",
  async () => {
    const taken = inbound();
    const { db } = fakeDb({ fireError: "no key" });
    const failed = await routeToTenantClaude(db, {
      ...message("קלוד מה איתו?"),
      inbound: taken.handle,
    });
    assert(failed.matched && !failed.fired);
    assertEquals(taken.reactions, ["👀"]);

    const left = inbound();
    await routeToTenantClaude(db, {
      ...message("שלום"),
      inbound: left.handle,
    });
    assertEquals(left.reactions, []);
  },
);

Deno.test(
  "routeOrgClaudeOrDirect asks for ❌ when the fire failed",
  async () => {
    const { db } = fakeDb({ fireError: "no key" });
    const routed = await routeOrgClaudeOrDirect(db, {
      ...message("קלוד מה איתו?"),
      connectionUserId: null,
    });
    assert(routed.handled);
    assertEquals(routed.reaction, "❌");
    assertEquals(routed.ackSenderUserId, "dani");
  },
);

Deno.test("a voice question is marked on its own org's request", async () => {
  const spoken = fakeDb();
  await routeToTenantClaude(spoken.db, message("🎤 קלוד מה המצב"));
  assertEquals(spoken.updates, [{ voice_note: true }]);
  assert(spoken.filters.includes("tenant_claude_requests.tenant_id=org"));
  assert(spoken.filters.includes("tenant_claude_requests.id=request-1"));

  const written = fakeDb();
  await routeToTenantClaude(written.db, message("קלוד מה המצב"));
  assertEquals(written.updates, []);
});

Deno.test(
  "a picture goes to the org's Claude with a way to see it",
  async (t) => {
    const picture = {
      read: () =>
        Promise.resolve({
          ok: true as const,
          bytes: new Uint8Array([1]),
          mime: "image/png" as const,
        }),
    };
    const FILE = /file="aios-file:[0-9a-f-]{36}\.png"/;

    await t.step("with or without words, in its owner's folder", async () => {
      for (const [text, words] of [
        ["מה זה?", "מה זה?"],
        ["[מדיה]", ""],
        ["", ""],
      ]) {
        const { db, fired, uploads } = fakeDb({ line: "line" });
        const outcome = await routeToTenantClaude(db, {
          ...message(text),
          picture,
        });
        assertEquals(outcome.matched, true);
        assertEquals(FILE.test(fired[0]), true, fired[0]);
        assertEquals(fired[0].endsWith(words || '")'), true, fired[0]);
        assertEquals(fired[0].includes("[מדיה]"), false);
        assertEquals(uploads.length, 1);
        assertEquals(
          uploads[0].startsWith("project-files/org/claude/dani/"),
          true,
        );
      }
    });

    await t.step("one that can't be read is said so, not guessed", async () => {
      const { db, fired } = fakeDb({ line: "line" });
      const unread = () =>
        Promise.resolve({ ok: false as const, refusal: "too_large" as const });
      await routeToTenantClaude(db, {
        ...message("מה זה?"),
        picture: { read: unread },
      });
      assertEquals(fired[0].includes("לא הצלחנו לקרוא"), true);
    });

    await t.step("one with a voice note's sign in its words too", async () => {
      const { db, fired, updates } = fakeDb({ line: "line" });
      await routeToTenantClaude(db, { ...message("🎤 מה זה?"), picture });
      assertEquals(FILE.test(fired[0]), true, fired[0]);
      assertEquals(updates, []);
    });

    await t.step("one of an unknown member's is not kept", async () => {
      const { db, fired, uploads } = fakeDb({
        line: "line",
        owners: ["dani", "raya"],
        lastError: "down",
      });
      const outcome = await routeToTenantClaude(db, {
        ...message("מה זה?"),
        picture,
      });
      assertEquals(outcome.matched && !outcome.fired, true);
      assertEquals([fired, uploads], [[], []]);
    });

    await t.step("one Carmen keeps is never read", async () => {
      const { db, fired, uploads } = fakeDb({ line: "line" });
      const outcome = await routeToTenantClaude(db, {
        ...message("כרמן, מה זה?"),
        picture,
      });
      assertEquals(outcome, { matched: false });
      assertEquals([fired, uploads], [[], []]);
    });
  },
);
