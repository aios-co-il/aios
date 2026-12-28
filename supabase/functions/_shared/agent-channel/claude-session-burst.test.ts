/** A burst of messages into one session, against a worker that sends them one at a time. */
import { assertEquals } from "jsr:@std/assert@1";
import {
  BUSY_WAIT_MS,
  CLAIM_WAIT_MS,
  deliverFollowup,
  type FollowupStore,
  type MessageStatus,
} from "./claude-session.ts";

const TICK_MS = 500;
/** What one `claude --cloud` send takes in Production. */
const SEND_MS = 4_000;

type Row = { prompt: string; status: MessageStatus; claimedAt: number };

/** Runs a burst to its end: all senders wait at once while the worker, if up, works. */
async function runBurst(prompts: Array<string>, workerUp: boolean) {
  let at = 0;
  let sleeping: Array<() => void> = [];
  const rows: Array<Row> = [];
  const delivered: Array<string> = [];

  /** The worker: closes a finished send, then claims the oldest queued row. */
  function work() {
    const sending = rows.find((row) => row.status === "sending");
    if (sending && at - sending.claimedAt < SEND_MS) {
      return;
    }
    if (sending) {
      sending.status = "sent";
      delivered.push(sending.prompt);
    }
    const next = rows.find((row) => row.status === "queued");
    if (next) {
      next.status = "sending";
      next.claimedAt = at;
    }
  }

  const store: FollowupStore = {
    queue: (prompt) => {
      rows.push({ prompt, status: "queued", claimedAt: 0 });
      return Promise.resolve(String(rows.length - 1));
    },
    status: (id) => Promise.resolve(rows[Number(id)].status),
    cancelQueued: (id) => {
      const row = rows[Number(id)];
      const queued = row.status === "queued";
      row.status = queued ? "cancelled" : row.status;
      return Promise.resolve(queued);
    },
    workerBusy: () =>
      Promise.resolve(rows.some((row) => row.status === "sending")),
  };

  let results: Array<boolean> | null = null;
  const burst = Promise.all(
    prompts.map((prompt) =>
      deliverFollowup({
        store,
        prompt,
        now: () => at,
        sleep: () => new Promise<void>((resolve) => sleeping.push(resolve)),
      }),
    ),
  ).then((sent) => {
    results = sent;
  });
  while (results === null) {
    // Lets every sender reach its next sleep before the clock moves.
    await new Promise((resolve) => setTimeout(resolve, 0));
    at += TICK_MS;
    if (workerUp) {
      work();
    }
    const ready = sleeping;
    sleeping = [];
    ready.forEach((resolve) => resolve());
  }
  await burst;
  return { results, delivered, tookMs: at };
}

const BURST = ["1", "2", "3", "4", "5", "6", "7", "8"];

Deno.test(
  "a burst reaches a busy worker whole, in order and once",
  async () => {
    const { results, delivered } = await runBurst(BURST, true);

    assertEquals(
      results,
      BURST.map(() => true),
    );
    assertEquals(delivered, BURST);
  },
);

Deno.test("a burst to a worker that is down is given up at once", async () => {
  const { results, delivered, tookMs } = await runBurst(BURST, false);

  assertEquals(
    results,
    BURST.map(() => false),
  );
  assertEquals(delivered, []);
  assertEquals(tookMs <= CLAIM_WAIT_MS + 2 * TICK_MS, true);
});

Deno.test(
  "a message a busy worker never reaches is given up after 2 minutes",
  async () => {
    let at = 0;
    const sent = await deliverFollowup({
      store: {
        queue: () => Promise.resolve("row-1"),
        status: () => Promise.resolve("queued"),
        cancelQueued: () => Promise.resolve(true),
        workerBusy: () => Promise.resolve(true),
      },
      prompt: "hi",
      now: () => at,
      sleep: (ms) => {
        at += ms;
        return Promise.resolve();
      },
    });

    assertEquals(sent, false);
    assertEquals(at, BUSY_WAIT_MS);
  },
);
