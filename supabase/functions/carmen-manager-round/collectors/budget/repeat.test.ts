import {
  assertEquals,
  assertNotEquals,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { change, outline, STAFF, STRANGER } from "./collector.test-fixture.ts";
import { AT, run, today } from "./collector.test-run.ts";

Deno.test("a budget that moves again the same day alerts again", async () => {
  const raised = change(STAFF, AT, 10000, 20000);
  const first = await run({ meta: today(raised) });
  const later = "2026-12-14T09:00:00+0000";
  const again = await run({
    meta: today(raised, change(STAFF, later, 20000, 40000)),
  });
  const back = await run({
    meta: today(raised, change(STAFF, later, 20000, 10000)),
  });
  const findings = [first, again, back].map((r) => r.result.candidates[0]);
  assertEquals(findings.map(outline), [
    ["c1", "critical", "team", 100, 200],
    ["c1", "critical", "team", 100, 400],
    ["c1", "critical", "team", 100, 100],
  ]);
  assertNotEquals(findings[0].fingerprint, findings[1].fingerprint);
  assertStringIncludes(findings[2].summary_he, "השתנה ל־200 וחזר ל־100");
});

Deno.test(
  "a closed finding returns only when the budget moves again",
  async () => {
    const closed = [
      { fingerprint: "meta:act_1:700:2026-12-14T08:00:00.000Z:1" },
    ];
    const same = await run({
      closed,
      meta: today(change(STRANGER, AT, 10000, 20000)),
    });
    assertEquals(same.result.candidates, []);
    const moved = await run({
      closed,
      meta: today(
        change(STRANGER, AT, 10000, 20000),
        change(STRANGER, "2026-12-14T09:00:00+0000", 20000, 21000),
      ),
    });
    assertEquals(moved.result.candidates.length, 1);
  },
);

Deno.test("a second change in the same second alerts again", async () => {
  const raised = change(STAFF, AT, 10000, 20000);
  const first = await run({ meta: today(raised) });
  const both = [raised, change(STAFF, AT, 20000, 40000)];
  const second = await run({ meta: today(...both) });
  const swapped = await run({ meta: today(...both.toReversed()) });
  const [one, two, other] = [first, second, swapped].map(
    (r) => r.result.candidates[0].fingerprint,
  );
  assertNotEquals(one, two);
  assertEquals(two, other);
});
