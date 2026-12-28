import { assertEquals } from "jsr:@std/assert@1";
import type { ToolExecutionContext } from "../tool-context.ts";
import { waitForDirectSend } from "./direct-send-turn.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

/** A single send whose line answers `wait`; what it slept and whether it may send. */
async function turn(
  wait: unknown,
  overrides: Partial<ToolExecutionContext> = {},
) {
  const { context, calls } = executorClient(() => wait, 200, {
    surface: "agent_direct",
    ...overrides,
  });
  const slept: Array<number> = [];
  const busy = await waitForDirectSend(context, "line", (ms) =>
    Promise.resolve(slept.push(ms)),
  );
  return { sends: busy === null, slept, asked: calls.length };
}

Deno.test("a Claude's single send waits for the line's turn", async () => {
  assertEquals(await turn(9000), { sends: true, slept: [9000], asked: 1 });
});

Deno.test("the in-app chat's send is not held", async () => {
  assertEquals(await turn(9000, { surface: "chat" }), {
    sends: true,
    slept: [],
    asked: 0,
  });
});

Deno.test(
  "a busy line refuses a new send but not an approved one",
  async () => {
    assertEquals((await turn(null)).sends, false);
    const approval = { outOfBand: true, approvalId: "a-1" };
    assertEquals((await turn(null, { approval })).sends, true);
  },
);

Deno.test("a failed reservation does not stop the send", async () => {
  const down = new Response(JSON.stringify({ message: "down" }), {
    status: 500,
  });
  assertEquals((await turn(down)).sends, true);
});
