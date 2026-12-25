import { assertEquals } from "jsr:@std/assert@1";
import { inboundHandle, markSeen, settleReaction } from "./inbound.ts";

/** A handle that records its reactions. */
function recorded(accepts = true) {
  const reactions: Array<string> = [];
  const handle = inboundHandle(null, (emoji) => {
    reactions.push(emoji);
    return Promise.resolve(accepts);
  });
  return { handle, reactions };
}

Deno.test("settleCarmenTurn", async (t) => {
  await t.step("replaces 👀 with ✅ once Carmen answered", async () => {
    const { handle, reactions } = recorded();
    markSeen(handle);
    const outcome = await handle.settleCarmenTurn({
      handled: true,
      outcome: "active",
    });
    assertEquals(outcome, "active");
    assertEquals(reactions, ["👀", "✅"]);
  });

  await t.step("puts ❌ when her turn failed", async () => {
    const { handle, reactions } = recorded();
    markSeen(handle);
    await handle.settleCarmenTurn({ handled: true, outcome: "error" });
    assertEquals(reactions, ["👀", "❌"]);
  });

  await t.step("clears 👀 when she left the message alone", async () => {
    const { handle, reactions } = recorded();
    markSeen(handle);
    const outcome = await handle.settleCarmenTurn({ handled: false });
    assertEquals(outcome, null);
    assertEquals(reactions, ["👀", ""]);
  });

  await t.step("never reacts to a message that got no 👀", async () => {
    const { handle, reactions } = recorded();
    await handle.settleCarmenTurn({ handled: true, outcome: "active" });
    assertEquals(reactions, []);
  });

  await t.step("gives no verdict when the line refused 👀", async () => {
    const { handle, reactions } = recorded(false);
    markSeen(handle);
    await handle.settleCarmenTurn({ handled: true, outcome: "active" });
    assertEquals(reactions, ["👀"]);
  });

  await t.step("passes the outcome on without a way to react", async () => {
    const handle = inboundHandle(null, null);
    markSeen(handle);
    assertEquals(
      await handle.settleCarmenTurn({ handled: true, outcome: "started" }),
      "started",
    );
  });
});

Deno.test("seenByCarmen", async (t) => {
  await t.step("puts 👀 once, however often she starts answering", async () => {
    const { handle, reactions } = recorded();
    handle.seenByCarmen();
    handle.seenByCarmen();
    await handle.settleCarmenTurn({ handled: true, outcome: "started" });
    assertEquals(reactions, ["👀", "✅"]);
  });

  await t.step("adds nothing to a message already marked", async () => {
    const { handle, reactions } = recorded();
    markSeen(handle);
    handle.seenByCarmen();
    await handle.settleCarmenTurn({ handled: true, outcome: "active" });
    assertEquals(reactions, ["👀", "✅"]);
  });
});

Deno.test("settleReaction leaves 👀 on long enough to be seen", async () => {
  const shownAt: Array<number> = [];
  const handle = inboundHandle(null, () => {
    shownAt.push(Date.now());
    return Promise.resolve(true);
  });
  markSeen(handle);
  await settleReaction(handle, "✅");
  const [seen, verdict] = shownAt;
  assertEquals(verdict - seen >= 500, true);
});
