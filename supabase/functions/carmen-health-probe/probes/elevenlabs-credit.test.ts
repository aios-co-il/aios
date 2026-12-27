import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { withConsoleErrors } from "../../_shared/testing/console-errors.ts";
import { checkElevenLabsCredit } from "./elevenlabs-credit.ts";

const NOON = new Date("2027-01-20T10:00:00Z");
/** 2027-01-27 13:20:44 UTC. */
const RESET = Date.UTC(2027, 0, 27, 13, 20, 44) / 1000;

type Alert = { alert_type: string; fired_at: string };

/** An alerts log with these rows, recording what is logged and sent. */
function world(alerts: Array<Alert> = [], logError: string | null = null) {
  const logged: Array<Record<string, unknown>> = [];
  const sent: Array<string> = [];
  const from = () => {
    const wanted: Record<string, string> = {};
    let since = "";
    const query = {
      select: () => query,
      eq: (column: string, value: string) => {
        wanted[column] = value;
        return query;
      },
      gte: (_column: string, value: string) => {
        since = value;
        return query;
      },
      limit: () =>
        Promise.resolve({
          data: alerts.filter(
            (a) => a.alert_type === wanted.alert_type && a.fired_at >= since,
          ),
          error: null,
        }),
      insert: (row: Record<string, unknown>) => {
        logged.push(row);
        return Promise.resolve({
          error: logError ? { message: logError } : null,
        });
      },
    };
    return query;
  };
  const rpc = (_name: string, args: { p_message: string }) => {
    sent.push(args.p_message);
    return Promise.resolve({ error: null });
  };
  return { db: { from, rpc } as never, logged, sent };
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
  it("warns before the credits run out, and logs it", async () => {
    const { db, logged, sent } = world();
    await checkElevenLabsCredit(db, "key", account(812), NOON);
    assertEquals(
      logged.map((row) => row.alert_type),
      ["credit_80"],
    );
    assertEquals(sent.length, 1);
    assertStringIncludes(sent[0], "81%");
    assertStringIncludes(sent[0], "27.1");
  });

  it("warns once per threshold in a billing cycle, and again in the next", async () => {
    const thisCycle = world([
      { alert_type: "credit_80", fired_at: "2026-12-27T13:30:00.000Z" },
    ]);
    await checkElevenLabsCredit(thisCycle.db, "key", account(812), NOON);
    assertEquals(thisCycle.sent, []);
    await checkElevenLabsCredit(thisCycle.db, "key", account(960), NOON);
    assertEquals(thisCycle.sent.length, 1);

    const lastCycle = world([
      { alert_type: "credit_80", fired_at: "2026-12-27T13:10:00.000Z" },
    ]);
    await checkElevenLabsCredit(lastCycle.db, "key", account(812), NOON);
    assertEquals(lastCycle.sent.length, 1);
  });

  it("stays quiet below the threshold, at night and without a key", async () => {
    const { db, logged, sent } = world();
    await checkElevenLabsCredit(db, "key", account(799), NOON);
    for (const night of ["2027-01-20T19:00:00Z", "2027-01-20T04:59:00Z"]) {
      await checkElevenLabsCredit(db, "key", account(990), new Date(night));
    }
    await checkElevenLabsCredit(db, "", account(990), NOON);
    assertEquals([logged, sent], [[], []]);
  });

  it("sends nothing when the alert cannot be logged, so it never repeats", async () => {
    const { db, sent } = world([], "down");
    const { logged } = await withConsoleErrors(() =>
      checkElevenLabsCredit(db, "key", account(812), NOON),
    );
    assertEquals(sent, []);
    assertStringIncludes(logged, "elevenlabs alert log failed");
  });
});
