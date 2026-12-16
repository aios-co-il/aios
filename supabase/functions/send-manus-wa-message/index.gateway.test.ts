// Characterization of send-manus-wa-message's gateway call: its answers,
// the retry on a 5xx or the gateway's own timeout, no retry after our own
// timeout, and a failed history insert. Each response and every request is
// pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { send, userSend, type Run } from "./recorded.test-fixture.ts";
import {
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const SCENARIOS: Array<[string, () => Promise<Run>]> = [
  [
    "answers a gateway refusal with 500 and no retry",
    () => send(userSend(gateway(new Status(400, { error: "bad number" })))),
  ],
  [
    "answers success:false with 500",
    () => send(userSend(gateway({ success: false, error: "not connected" }))),
  ],
  [
    "retries a gateway 5xx once and sends",
    () =>
      send(
        userSend(
          gateway(new Status(502, { error: "down" }), {
            success: true,
            messageId: "wamid-2",
          }),
        ),
      ),
  ],
  [
    "retries the gateway's own timeout",
    () =>
      send(
        userSend(
          gateway(
            { success: false, error: "timeout of 8000ms exceeded" },
            { success: true, messageId: "wamid-3" },
          ),
        ),
      ),
  ],
  [
    "gives up after two 5xx answers",
    () => send(userSend(gateway(new Status(503, "busy")))),
  ],
  [
    "retries a network error",
    () =>
      send(
        userSend(
          gateway(new TypeError("connection reset"), {
            success: true,
            messageId: "wamid-4",
          }),
        ),
      ),
  ],
  [
    "answers 202 without retry when our fetch times out",
    () => send(userSend(gateway(aborted()))),
  ],
  [
    "keeps a reply that is not JSON",
    () => send(userSend(gateway(new Response("OK")))),
  ],
  [
    "still answers success when the history insert fails",
    () =>
      send(
        userSend(
          rest("POST", "chat_messages", new Status(500, { message: "x" })),
        ),
      ),
  ],
];

Deno.test("send-manus-wa-message gateway", async (t) => {
  for (const [name, run] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run());
    });
  }
});

/** The gateway answers each attempt in turn. */
function gateway(...answers: Array<unknown>): Route {
  let attempt = 0;
  return (call) => {
    if (!call.url.includes("/api/v1/instances/")) {
      return undefined;
    }
    const answer = answers[Math.min(attempt, answers.length - 1)];
    attempt += 1;
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  };
}

/** A fetch that timed out on our side. */
function aborted(): Error {
  return new DOMException("The signal has been aborted", "AbortError");
}
