import { assert, assertEquals } from "jsr:@std/assert@1";
import { PARKED_RETRY_MS, resendParked } from "./parked.ts";
import type { ParkedRequest, SendResult } from "./parked-queue.ts";
import { delayedPrompt, droppedLine } from "./parked-words.ts";
import { fakeDb, scopedTo } from "./fake-db.test-fixture.ts";

const NOW = Date.parse("2026-12-28T15:00:00Z");
const ROUTE = {
  id: "r-1",
  label: "לילו",
  engine: "claude",
  cloud_session_id: "session_abc",
};
const PROMPT =
  "תבדוק את הקמפיין\n\n--- Shared memory: every agent ---\n[open]\n\n--- AIOS · Carmen לילו ---";

function parked(id: string, minutesAgo: number): ParkedRequest {
  return {
    id,
    tenant_id: "t-1",
    route_id: "r-1",
    conversation_id: "c-1",
    created_at: new Date(NOW - minutesAgo * 60_000).toISOString(),
    parked_prompt: PROMPT,
    reply_whatsapp: null,
  };
}

/** Runs once over `old` and `recent` messages; `moves` answers each status change in turn. */
async function run(args: {
  old?: Array<ParkedRequest>;
  recent?: Array<ParkedRequest>;
  moves?: Array<unknown>;
  result?: SendResult;
}) {
  const { sb, calls } = fakeDb({
    carmen_project_requests: [
      { data: args.old ?? [] },
      // The old messages are closed before the recent ones are read.
      ...(args.old ?? []).map(() => ({ data: { id: "moved" } })),
      { data: args.recent ?? [] },
      ...(args.moves ?? []).map((data) => ({ data })),
    ],
    carmen_project_routes: Array.from({ length: 9 }, () => ({ data: ROUTE })),
  });
  const sent: Array<string> = [];
  const told: Array<string> = [];
  const counts = await resendParked(sb, NOW, {
    deliver: (_sb, request) => {
      sent.push(request.id);
      return Promise.resolve(args.result ?? "sent");
    },
    tell: (_sb, _request, _route, text) => {
      told.push(text);
      return Promise.resolve();
    },
  });
  const updates = calls.flatMap((call) =>
    call.steps
      .filter(([step]) => step === "update")
      .map(([, [row]]) => {
        assert(scopedTo(call, "t-1"));
        return row as { status?: string; parked_prompt?: null };
      }),
  );
  return { counts, sent, told, updates };
}

const OK = { id: "moved" };

Deno.test("parked messages are sent again, oldest first", async () => {
  const { counts, sent, told, updates } = await run({
    recent: [parked("a", 20), parked("b", 10)],
    moves: [OK, OK, OK, OK],
  });

  assertEquals(sent, ["a", "b"]);
  assertEquals(counts, { resent: 2, dropped: 0 });
  assertEquals(told, []);
  // Settled before the send, and its text cleared after it.
  assertEquals(updates[0].status, "sent");
  assertEquals(updates[1], { parked_prompt: null });
});

Deno.test(
  "a route that still refuses keeps its messages, in order",
  async () => {
    const { counts, sent, updates } = await run({
      recent: [parked("a", 20), parked("b", 10)],
      moves: [OK, OK],
      result: "refused",
    });

    assertEquals(sent, ["a"]);
    assertEquals(counts, { resent: 0, dropped: 0 });
    assertEquals(updates.at(-1), { status: "parked" });
  },
);

Deno.test("a message another run took is not sent again", async () => {
  const { sent } = await run({ recent: [parked("a", 20)], moves: [null] });

  assertEquals(sent, []);
});

Deno.test("an unconfirmed send is told and never repeated", async () => {
  const { told, updates } = await run({
    recent: [parked("a", 20)],
    moves: [OK, OK],
    result: "unconfirmed",
  });

  assert(told[0].includes("לא קיבלתי אישור"));
  assertEquals(updates.at(-1), { parked_prompt: null });
});

Deno.test(
  "an old message is dropped and its chat asked to resend",
  async () => {
    const { counts, sent, told, updates } = await run({
      old: [parked("a", PARKED_RETRY_MS / 60_000 + 5)],
    });

    assertEquals(sent, []);
    assertEquals(counts, { resent: 0, dropped: 1 });
    assertEquals(updates[0].status, "failed");
    assertEquals(updates[0].parked_prompt, null);
    assert(told[0].includes("כדאי לשלוח שוב"));
    assert(told[0].endsWith('ההודעה: "תבדוק את הקמפיין"'));
  },
);

Deno.test("the project is told the message is late", () => {
  const text = delayedPrompt(PROMPT, "2026-12-28T14:40:00Z", NOW);

  assert(text.includes("16:40 Israel time, 20 minutes ago"));
  assert(text.includes("do not act on it a second time"));
  assert(text.endsWith(PROMPT));
});

Deno.test("the dropped line opens in Hebrew and quotes only the user", () => {
  const line = droppedLine({ label: "CTO" }, parked("a", 20));

  assert(line.startsWith("ההודעה ל-CTO מ-16:40"));
  assert(!line.includes("Shared memory"));
});
