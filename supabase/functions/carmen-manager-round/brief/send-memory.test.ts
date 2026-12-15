import { assertEquals } from "jsr:@std/assert@1";
import { world } from "../tests/fake-world.ts";
import { brief, SINCE, SLOT_TIME } from "./send.test-fixture.ts";

Deno.test(
  "sendBriefIfDue keeps the brief in shared memory (aios#1752)",
  async (t) => {
    await t.step(
      "a brief that went out is kept in the person's shared memory; a failed one is not",
      async () => {
        const team = { mode: "team", notify_since: SINCE };
        const w = world({ now: SLOT_TIME });
        await brief(w, team);
        assertEquals(w.remembered.length, 1);
        assertEquals(w.remembered[0].text, w.sent[0].message);

        const failed = world({ now: SLOT_TIME });
        failed.sendStatus = "no_line";
        await brief(failed, team);
        assertEquals(failed.remembered, []);
      },
    );
  },
);
