import { assertEquals } from "jsr:@std/assert@1";
import { change, STRANGER, TENANT } from "./collector.test-fixture.ts";
import { AT, run, today } from "./collector.test-run.ts";

Deno.test("a member is known in Meta by the full name", async () => {
  const member = { actor_id: "777", actor_name: "noa member" };
  const small = await run({ meta: today(change(member, AT, 10000, 11000)) });
  assertEquals(small.result.candidates, []);
  const large = await run({ meta: today(change(member, AT, 10000, 15000)) });
  assertEquals(large.result.candidates[0].evidence.doer, "team");
  const firstNameOnly = await run({
    meta: today(
      change({ actor_id: "778", actor_name: "Alex" }, AT, 10000, 11000),
    ),
  });
  assertEquals(firstNameOnly.result.candidates[0].evidence.doer, "unknown");
});

Deno.test("a dismissed finding teaches who its people are", async () => {
  const meta = today(change(STRANGER, AT, 10000, 11000));
  const before = await run({ meta });
  const { evidence } = before.result.candidates[0];
  assertEquals(evidence.unknown_actors, ["meta:999"]);
  const { result, calls } = await run({
    meta,
    dismissed: [{ evidence, resolved_at: "2026-12-14T09:00:00+00:00" }],
  });
  assertEquals(result.candidates, []);
  const read = calls.find(
    (call) => call.query.get("status") === "eq.dismissed",
  );
  assertEquals(read?.query.get("tenant_id"), `eq.${TENANT}`);
  const later = await run({ meta }, { watermark: result.watermark });
  assertEquals(later.result.candidates, []);
});
