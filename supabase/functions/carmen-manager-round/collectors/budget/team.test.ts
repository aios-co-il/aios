import { assertEquals } from "jsr:@std/assert@1";
import { change } from "./collector.test-fixture.ts";
import { AT, run, today } from "./collector.test-run.ts";

Deno.test(
  "a member is known in Meta by the full name, and a large change still goes out at once",
  async () => {
    const member = { actor_id: "777", actor_name: "noa member" };
    const small = await run({ meta: today(change(member, AT, 10000, 11000)) });
    assertEquals(small.result.candidates, []);
    const large = await run({ meta: today(change(member, AT, 10000, 15000)) });
    assertEquals(large.result.candidates[0].evidence.doer, "team");
    assertEquals(large.result.candidates[0].severity, "critical");
    const firstNameOnly = await run({
      meta: today(
        change({ actor_id: "778", actor_name: "Alex" }, AT, 10000, 11000),
      ),
    });
    assertEquals(firstNameOnly.result.candidates[0].evidence.doer, "unknown");
  },
);
