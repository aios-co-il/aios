/** Whole runs of the watchdog over in-memory tables: claim, take-over and Grok's answer. */
import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { reportGrokSilence } from "./grok-silence.ts";
import { createWatchdogHandler } from "./handler.ts";
import { type Row, tableDb } from "./table-db.test-fixture.ts";
import { takeOver } from "./takeover.ts";

const START = Date.parse("2026-12-22T11:20:00.000Z");
const MINUTE = 60_000;

/** An ISO time some minutes after START. */
function at(minutes: number): string {
  return new Date(START + minutes * MINUTE).toISOString();
}

/** A private WhatsApp request the project took and has not answered. */
function request(id: string, createdAt: string): Row {
  return {
    id,
    tenant_id: "t-1",
    route_id: "r-1",
    kind: "chat",
    channel: "whatsapp",
    status: "sent",
    last_reply_at: null,
    fallback_at: null,
    created_at: createdAt,
    reply_whatsapp: { tenant_id: "t-1", phone_number: "972500000000" },
    watch: { text: `הודעה ${id}`, integration_id: "i-1" },
  };
}

/** The tables of one org with one Claude route and its Grok conversation. */
function outage(requests: Array<Row>, grokTakes = true) {
  const answers: Array<Row> = [];
  const told: Array<string> = [];
  const chat = { reachable: true };
  const sb = tableDb({
    carmen_project_requests: requests,
    carmen_project_routes: [
      {
        id: "r-1",
        tenant_id: "t-1",
        label: "לילו",
        engine: "claude",
        active: true,
      },
    ],
    agent_channel_sessions: [
      {
        tenant_id: "t-1",
        provider: "grok",
        conversation_id: "c-1",
        metadata: { whatsapp_agent: { project_route_id: "r-1" } },
      },
    ],
    ai_conversation_messages: answers,
  });
  function tell(_sb: unknown, _target: unknown, text: string) {
    told.push(text);
    return Promise.resolve(chat.reachable);
  }
  const handle = createWatchdogHandler({
    isServiceCaller: () => true,
    enabled: () => true,
    createSupabase: () => sb,
    takeOver: (client, claimed, run) =>
      takeOver(client, claimed, run, {
        toGrok: () => Promise.resolve(grokTakes),
        tell,
      }),
    reportSilence: (client, now) => reportGrokSilence(client, now, tell),
    resendParked: () => Promise.resolve({ resent: 0, dropped: 0 }),
  });

  /** One cron run at START + minutes, on a clock that moves with every reading. */
  async function runAt(minutes: number) {
    const realNow = Date.now;
    let clock = START + minutes * MINUTE;
    Date.now = () => clock++;
    try {
      const response = await handle(
        new Request("https://x/", { method: "POST" }),
      );
      return await response.json();
    } finally {
      Date.now = realNow;
    }
  }

  /** An answer in a conversation, with the columns the check filters on. */
  function answer(minutes: number, over: Row = {}) {
    answers.push({
      tenant_id: "t-1",
      conversation_id: "c-1",
      role: "assistant",
      event_type: "message",
      created_at: at(minutes),
      ...over,
    });
  }
  return { runAt, answer, told, chat };
}

Deno.test("the first take-over alerts once in the window", async () => {
  const { runAt, answer, told } = outage([
    request("a", at(-11)),
    request("b", at(-10.5)),
    request("c", at(-5)),
  ]);

  const first = await runAt(0);
  assertEquals(first.taken, { a: "grok", b: "grok" });
  assertEquals(told.length, 1);
  assertStringIncludes(told[0], "אין תשובה מ-לילו כבר 10 דקות");

  const second = await runAt(6);
  answer(7);
  assertEquals(second.taken, { c: "grok" });
  assertEquals(told.length, 1);
});

Deno.test(
  "another sweep's meeting summary does not hide the alert",
  async () => {
    const summary = {
      ...request("m", at(-60)),
      kind: "meeting_summary",
      fallback_at: at(-30),
      watch: null,
    };
    const { runAt, told } = outage([request("a", at(-11)), summary]);
    await runAt(0);
    assertEquals(told.length, 1);
  },
);

Deno.test("a message Grok took and did not answer", async (t) => {
  await t.step(
    "gets one line after 10 minutes, then its text goes",
    async () => {
      const waiting = request("a", at(-11));
      // Not an answer: before the take-over, the user's own message, another org's.
      const { runAt, answer, told } = outage([waiting]);
      answer(-20);
      answer(1, { role: "user" });
      answer(1, { tenant_id: "t-2" });
      await runAt(0);

      assertEquals((await runAt(8)).silent, 0);
      assertEquals(waiting.watch !== null, true);
      assertEquals((await runAt(12)).silent, 1);
      assertEquals(told.length, 2);
      assertStringIncludes(told[1], "וגם לא מגרוק");
      assertStringIncludes(told[1], "הודעה a");
      assertEquals(waiting.watch, null);

      assertEquals((await runAt(14)).silent, 0);
      assertEquals(told.length, 2);
    },
  );

  await t.step("gets no line once Grok answered", async () => {
    const waiting = request("a", at(-11));
    const { runAt, answer, told } = outage([waiting]);
    await runAt(0);
    answer(3);
    assertEquals((await runAt(12)).silent, 0);
    assertEquals(told.length, 1);
    assertEquals(waiting.watch, null);
  });

  await t.step("gets no line once the project answered late", async () => {
    const waiting = request("a", at(-11));
    const { runAt, told } = outage([waiting]);
    await runAt(0);
    waiting.last_reply_at = at(5);
    assertEquals((await runAt(12)).silent, 0);
    assertEquals(told.length, 1);
    assertEquals(waiting.watch, null);
  });

  await t.step("is not told twice when the line fails to send", async () => {
    const { runAt, told, chat } = outage([request("a", at(-11))]);
    await runAt(0);
    chat.reachable = false;
    assertEquals((await runAt(12)).silent, 0);
    await runAt(14);
    assertEquals(told.length, 2);
  });

  await t.step("keeps its 10 minutes when taken over late", async () => {
    const { runAt, told } = outage([request("a", at(-59))]);
    await runAt(0);
    assertEquals((await runAt(8)).silent, 0);
    assertEquals((await runAt(12)).silent, 1);
    assertEquals(told.length, 2);
  });
});

Deno.test("a message Grok refused gets only the refusal line", async () => {
  const refused = request("a", at(-11));
  const { runAt, told } = outage([refused], false);
  assertEquals((await runAt(0)).taken, { a: "grok_failed" });
  assertEquals(refused.watch, null);
  await runAt(12);
  assertEquals(told.length, 1);
});
