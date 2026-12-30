import { assertEquals } from "jsr:@std/assert@1";

import { sleep } from "./install.ts";
import { MAX_LINE_WAIT_MS, WAIT_BUDGET_MS, WAIT_WINDOW_MS } from "./limits.ts";
import { createPacedFetch, type PacedFetchDeps } from "./paced-fetch.ts";
import { reserveLineSend } from "./reserve.ts";

const SEND = "https://api.green-api.com/waInstance1101/sendMessage/token";

/** A paced fetch over a fake clock, and what it did in order. */
function setup(reserve: PacedFetchDeps["reserve"]) {
  const log: Array<string> = [];
  const clock = { now: 0 };
  const paced = createPacedFetch({
    fetch: (input) => {
      log.push(`fetch ${new URL(String(input)).pathname.split("/")[2]}`);
      return Promise.resolve(new Response("{}"));
    },
    reserve,
    sleep: (ms) => {
      log.push(`wait ${ms}`);
      clock.now += ms;
      return Promise.resolve();
    },
    now: () => clock.now,
  });
  return { paced, log, clock };
}

Deno.test("a send waits for its line's turn", async () => {
  const waits = [0, 7000];
  const { paced, log } = setup(() => Promise.resolve(waits.shift() ?? 0));

  await paced(SEND, { method: "POST" });
  await paced(SEND, { method: "POST" });

  assertEquals(log, ["fetch sendMessage", "wait 7000", "fetch sendMessage"]);
});

Deno.test("any other call never asks for a turn", async () => {
  const { paced, log } = setup(() => {
    throw new Error("must not reserve");
  });
  await paced("https://api.green-api.com/waInstance1101/getSettings/token");

  assertEquals(log, ["fetch getSettings"]);
});

Deno.test("a failing database does not lose the message", async () => {
  const { paced, log } = setup(() => Promise.reject(new Error("db down")));
  await paced(SEND, { method: "POST" });

  assertEquals(log, ["fetch sendMessage"]);
});

Deno.test("the waits of one instance stay inside the budget", async () => {
  const limits: Array<number> = [];
  const { paced, clock } = setup((_line, maxWaitMs) => {
    limits.push(maxWaitMs);
    return Promise.resolve(maxWaitMs >= 20_000 ? 20_000 : null);
  });
  for (let i = 0; i < 6; i++) {
    await paced(SEND, { method: "POST" });
  }
  assertEquals(clock.now <= WAIT_BUDGET_MS, true);
  assertEquals(limits[0], MAX_LINE_WAIT_MS);
  assertEquals(limits.at(-1), WAIT_BUDGET_MS - 80_000);

  clock.now += WAIT_WINDOW_MS;
  await paced(SEND, { method: "POST" });
  assertEquals(limits.at(-1), MAX_LINE_WAIT_MS);
});

Deno.test("a caller that gives up ends the wait", async () => {
  const caller = new AbortController();
  const waiting = sleep(60_000, caller.signal);
  caller.abort();

  await waiting;
});

Deno.test("reserveLineSend reads the wait and refuses an error", async () => {
  const project = { url: "https://db.example", serviceRoleKey: "key" };
  function answer(body: string, status = 200) {
    return reserveLineSend(
      project,
      () => Promise.resolve(new Response(body, { status })),
      "green_api:1",
      1000,
    ).catch((error: Error) => error.message);
  }

  assertEquals(await answer("4200"), 4200);
  assertEquals(await answer("null"), null);
  assertEquals(
    await answer('{"message":"no function"}', 404),
    "reserve_unofficial_line_send answered 404",
  );
});
