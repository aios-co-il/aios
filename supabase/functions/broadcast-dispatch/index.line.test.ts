// A list send on a gateway line: the shared random gap, the one-run claim and
// the stop when the line is disconnected.
import { assertEquals } from "jsr:@std/assert@1";
import {
  broadcast,
  dispatch,
  lineWaits,
  LINE_ID,
  queue,
  working,
  type Run,
} from "./index.test-fixture.ts";
import {
  external,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const LIST = {
  provider: "manus_wa",
  throttle_min_seconds: 6,
  throttle_max_seconds: 20,
  line_daily_cap: 100,
};
const contact = (n: number) => ({
  id: `r${n}`,
  entity_type: "manual",
  phone: `97252000000${n}`,
});

/** One run over a list of two, with the gateway answering `answer`. */
function runList(answer: Record<string, unknown>, routes: Array<Route> = []) {
  return dispatch([
    ...routes,
    ...working(broadcast(LIST), 2, 1),
    queue(contact(1), contact(2)),
    external("functions/v1/send-manus-wa-message", answer),
  ]);
}
const callsTo = (run: Run, part: string, method = "POST") =>
  run.calls.filter((c) => c.method === method && c.url.includes(part));
const sent = (run: Run) => callsTo(run, "send-manus-wa-message").length;

Deno.test("each send waits for the line's own turn", async () => {
  const run = await runList({ success: true, messageId: "m-1" });
  assertEquals(sent(run), 2);
  const slots = callsTo(run, "reserve_line_send_slot").map(
    (c) => c.body as Record<string, unknown>,
  );
  assertEquals(slots.length, 3);
  assertEquals(slots[0].p_integration_id, LINE_ID);
  assertEquals(slots[0].p_min_gap_seconds, 6);
  assertEquals(slots[0].p_max_gap_seconds, 20);
});

Deno.test("a line busy past the run's time claims nobody", async () => {
  const run = await runList({ success: true }, [lineWaits(null)]);
  assertEquals(sent(run), 0);
  assertEquals(callsTo(run, "claim_broadcast_recipient").length, 0);
});

Deno.test("a disconnected line pauses the list after one message", async () => {
  const run = await runList({
    success: true,
    queued: true,
    lineStatus: "DISCONNECTED",
  });
  assertEquals(sent(run), 1);
  assertEquals(callsTo(run, "broadcast_recipients", "PATCH")[0].body, {
    status: "failed",
    error: "queued_at_gateway",
  });
  assertEquals(
    callsTo(run, "broadcasts?", "PATCH").some(
      (c) => (c.body as { status?: string }).status === "paused",
    ),
    true,
  );
});

Deno.test(
  "one message kept by a connected gateway does not stop the list",
  async () => {
    const run = await runList({
      success: true,
      queued: true,
      lineStatus: null,
    });
    assertEquals(sent(run), 2);
  },
);
