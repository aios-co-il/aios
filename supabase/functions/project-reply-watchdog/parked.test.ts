import { assert, assertEquals } from "jsr:@std/assert@1";
import { PARKED_RETRY_MS, type ParkedSends, resendParked } from "./parked.ts";
import type { ParkedRequest, SendResult } from "./parked-queue.ts";
import { delayedPrompt, droppedLine } from "./parked-words.ts";
import { type Call, fakeDb, scopedTo } from "./fake-db.test-fixture.ts";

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

/**
 * Runs once over `old` messages, then over `recent`: the table's answers in turn, one message per
 * read and then its status changes.
 */
async function run(args: {
  old?: Array<ParkedRequest>;
  recent?: Array<unknown>;
  result?: SendResult;
  route?: Record<string, unknown>;
  clock?: () => number;
}) {
  const { sb, calls } = fakeDb({
    carmen_project_requests: [
      { data: args.old ?? [] },
      // The old messages are closed before the recent ones are read.
      ...(args.old ?? []).map(() => ({ data: { id: "moved" } })),
      ...(args.recent ?? []).map((data) => ({ data })),
    ],
    carmen_project_routes: Array.from({ length: 9 }, () => ({
      data: args.route ?? ROUTE,
    })),
  });
  const sent: Array<string> = [];
  const told: Array<string> = [];
  const sends: ParkedSends = {
    deliver: (_sb, request) => {
      sent.push(request.id);
      return Promise.resolve(args.result ?? "sent");
    },
    tell: (_sb, _request, _route, text) => {
      told.push(text);
      return Promise.resolve();
    },
  };
  const counts = await resendParked(sb, sends, args.clock ?? (() => NOW));
  const updates = calls.flatMap((call) =>
    call.steps
      .filter(([step]) => step === "update")
      .map(([, [row]]) => {
        assert(scopedTo(call, "t-1"));
        return row as { status?: string; parked_prompt?: null };
      }),
  );
  return { counts, sent, told, updates, calls };
}

const OK = { id: "moved" };

/** The `active` values a run's first route lookup accepts. */
function routeStates(calls: Array<Call>): unknown {
  const lookup = calls.find(({ table }) => table === "carmen_project_routes");
  return lookup?.steps.find(
    ([step, args]) => step === "in" && args[0] === "active",
  )?.[1][1];
}

Deno.test("parked messages are sent again, oldest first", async () => {
  const { counts, sent, told, updates, calls } = await run({
    recent: [[parked("a", 20)], OK, OK, [parked("b", 10)], OK, OK],
  });

  assertEquals(sent, ["a", "b"]);
  assertEquals(counts, { resent: 2, dropped: 0 });
  assertEquals(told, []);
  // Settled before the send, and its text cleared after it.
  assertEquals(updates[0].status, "sent");
  assertEquals(updates[1], { parked_prompt: null });
  // Only an active route is sent to.
  assertEquals(routeStates(calls), [true]);
});

Deno.test(
  "a route that still refuses keeps its messages, in order",
  async () => {
    const { counts, sent, updates, calls } = await run({
      recent: [[parked("a", 20)], OK, OK, []],
      result: "refused",
    });

    assertEquals(sent, ["a"]);
    assertEquals(counts, { resent: 0, dropped: 0 });
    assertEquals(updates.at(-1), { status: "parked" });
    // The next read passes over the route, so other routes get the rest of the run.
    const reads = calls.filter(({ steps }) =>
      steps.some(([step]) => step === "limit"),
    );
    assert(
      reads
        .at(-1)
        ?.steps.some(
          ([step, args]) => step === "not" && args.includes("(r-1)"),
        ),
    );
  },
);

Deno.test("a message is sent whatever engine its route has now", async () => {
  const { sent } = await run({
    recent: [[parked("a", 20)], OK, OK, []],
    route: { ...ROUTE, engine: "grok" },
  });

  assertEquals(sent, ["a"]);
});

Deno.test("each read counts the hour from its own time", async () => {
  let now = NOW;
  const { calls } = await run({
    recent: [[parked("a", 20)], OK, OK, []],
    clock: () => (now += 20_000),
  });

  const since = calls.flatMap(({ steps }) =>
    steps.filter(([step]) => step === "gt").map(([, args]) => args[1]),
  );
  assertEquals(since.at(-1), new Date(now - PARKED_RETRY_MS).toISOString());
});

Deno.test(
  "a prompt the late note makes too long is dropped at once",
  async () => {
    const long = { ...parked("a", 20), parked_prompt: "x".repeat(99_990) };
    const { counts, sent, told } = await run({ recent: [[long], OK, []] });

    assertEquals(sent, []);
    assertEquals(counts, { resent: 0, dropped: 1 });
    assertEquals(told.length, 1);
  },
);

Deno.test("a message another run took is not sent again", async () => {
  const { sent } = await run({ recent: [[parked("a", 20)], null] });

  assertEquals(sent, []);
});

Deno.test("an unconfirmed send is told and never repeated", async () => {
  const { told, updates } = await run({
    recent: [[parked("a", 20)], OK, OK, []],
    result: "unconfirmed",
  });

  assert(told[0].includes("לא קיבלתי אישור"));
  assertEquals(updates.at(-1), { parked_prompt: null });
});

Deno.test(
  "an old message is dropped and its chat asked to resend",
  async () => {
    const { counts, sent, told, updates, calls } = await run({
      old: [parked("a", PARKED_RETRY_MS / 60_000 + 5)],
    });

    assertEquals(sent, []);
    assertEquals(counts, { resent: 0, dropped: 1 });
    assertEquals(updates[0].status, "failed");
    assertEquals(updates[0].parked_prompt, null);
    assert(told[0].includes("כדאי לשלוח שוב"));
    assert(told[0].endsWith('ההודעה: "תבדוק את הקמפיין"'));
    // The chat is told even when its route was switched off meanwhile.
    assertEquals(routeStates(calls), [true, false]);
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
