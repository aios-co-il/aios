import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { leadReplyGuard, parseLeadReplyGuard } from "./reply-guard.ts";

const since = new Date("2026-12-11T20:00:00Z");

Deno.test("leadReplyGuard", async (t) => {
  await t.step("guards the run's lead from the pause time", () => {
    assertEquals(leadReplyGuard(true, { lead_id: "lead-1" }, since), {
      lead_id: "lead-1",
      since: "2026-12-11T20:00:00.000Z",
    });
  });

  await t.step("is null when the step does not ask", () => {
    assertStrictEquals(
      leadReplyGuard(undefined, { lead_id: "lead-1" }, since),
      null,
    );
  });

  await t.step("is null for a run about no lead", () => {
    assertStrictEquals(leadReplyGuard(true, {}, since), null);
  });
});

Deno.test("parseLeadReplyGuard", async (t) => {
  await t.step("reads a stored guard back", () => {
    const stored = { lead_id: "lead-1", since: "2026-12-11T20:00:00.000Z" };

    assertEquals(parseLeadReplyGuard(stored), stored);
  });

  await t.step("rejects a guard without a valid time", () => {
    assertStrictEquals(parseLeadReplyGuard({ lead_id: "lead-1" }), null);
    assertStrictEquals(
      parseLeadReplyGuard({ lead_id: "lead-1", since: "soon" }),
      null,
    );
  });
});

Deno.test("leadReplyGuard cuts the wait start to the whole second", () => {
  // Meta stores a reply sent at 20:00:00.800 as 20:00:00.000; a wait that
  // started at 20:00:00.500 must still see it.
  assertEquals(
    leadReplyGuard(
      true,
      { lead_id: "lead-1" },
      new Date("2026-12-11T20:00:00.500Z"),
    ),
    { lead_id: "lead-1", since: "2026-12-11T20:00:00.000Z" },
  );
});
