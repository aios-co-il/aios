import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { withConsoleErrors } from "../../_shared/testing/console-errors.ts";
import { checkElevenLabsCredit } from "./elevenlabs-credit.ts";

const NOON = new Date("2027-01-20T10:00:00Z");
/** 2027-01-27 13:20:44 UTC. */
const RESET = Date.UTC(2027, 0, 27, 13, 20, 44) / 1000;

/** An alerts log that holds these alert types, recording the rows added to it. */
function world(taken: Array<string> = [], logError?: string) {
  const logged: Array<{ alert_type: string; reason: string }> = [];
  function insert(row: { alert_type: string; reason: string }) {
    const duplicate = [
      ...taken,
      ...logged.map((other) => other.alert_type),
    ].includes(row.alert_type);
    const error = logError
      ? { message: logError, code: "08006" }
      : duplicate
        ? { message: "duplicate key", code: "23505" }
        : null;
    if (!error) {
      logged.push(row);
    }
    return Promise.resolve({ error });
  }
  return { db: { from: () => ({ insert }) } as never, logged };
}

/** An account that used this many of its 1,000 credits. */
function account(used: number) {
  return () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          character_count: used,
          character_limit: 1000,
          next_character_count_reset_unix: RESET,
        }),
      ),
    );
}

describe("checkElevenLabsCredit", () => {
  it("logs that the credits run out", async () => {
    const { db, logged } = world();
    await checkElevenLabsCredit(db, "key", account(812), NOON);
    assertEquals(logged.length, 1);
    assertEquals(logged[0].alert_type, "credit_80:2027-01-27");
    assertStringIncludes(logged[0].reason, "81%");
    assertStringIncludes(logged[0].reason, "27.1");
  });

  it("logs once per threshold in a billing cycle, and again in the next", async () => {
    const thisCycle = world(["credit_80:2027-01-27"]);
    await checkElevenLabsCredit(thisCycle.db, "key", account(812), NOON);
    assertEquals(thisCycle.logged, []);
    await checkElevenLabsCredit(thisCycle.db, "key", account(960), NOON);
    assertEquals(thisCycle.logged.length, 1);

    const lastCycle = world(["credit_80:2026-12-27"]);
    await checkElevenLabsCredit(lastCycle.db, "key", account(812), NOON);
    assertEquals(lastCycle.logged.length, 1);
  });

  it("stays quiet below the threshold, at night and without a key", async () => {
    const { db, logged } = world();
    await checkElevenLabsCredit(db, "key", account(799), NOON);
    for (const night of ["2027-01-20T19:00:00Z", "2027-01-20T04:59:00Z"]) {
      await checkElevenLabsCredit(db, "key", account(990), new Date(night));
    }
    await checkElevenLabsCredit(db, "", account(990), NOON);
    assertEquals(logged, []);
  });

  it("says so when the log refuses the row", async () => {
    const { db } = world([], "down");
    const { logged } = await withConsoleErrors(() =>
      checkElevenLabsCredit(db, "key", account(812), NOON),
    );
    assertStringIncludes(logged, "elevenlabs alert log failed");
  });
});
