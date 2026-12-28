import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { withConsoleErrors } from "../../_shared/testing/console-errors.ts";
import { checkElevenLabsCredit } from "./elevenlabs-credit.ts";

const NOON = new Date("2027-01-20T10:00:00Z");
/** 2027-01-27 13:20:44 UTC. */
const RESET = Date.UTC(2027, 0, 27, 13, 20, 44) / 1000;

/** An alerts log that holds these alert types, recording what is logged, sent and released. */
function world(
  taken: Array<string> = [],
  errors: {
    log?: string;
    notify?: { message: string; code?: string };
  } = {},
) {
  const logged: Array<string> = [];
  const sent: Array<string> = [];
  const released: Array<string> = [];
  const insert = (row: { alert_type: string }) => {
    const duplicate = [...taken, ...logged].includes(row.alert_type);
    const error = errors.log
      ? { message: errors.log, code: "08006" }
      : duplicate
        ? { message: "duplicate key", code: "23505" }
        : null;
    if (!error) {
      logged.push(row.alert_type);
    }
    const reply = { data: error ? null : { id: row.alert_type }, error };
    return { select: () => ({ single: () => Promise.resolve(reply) }) };
  };
  const remove = () => {
    const query = {
      eq: (column: string, value: string) => {
        if (column === "id") {
          released.push(value);
        }
        return query;
      },
      error: null,
    };
    return query;
  };
  const from = () => ({ insert, delete: remove });
  const rpc = (_name: string, args: { p_message: string }) => {
    sent.push(args.p_message);
    return Promise.resolve({ error: errors.notify ?? null });
  };
  return { db: { from, rpc } as never, logged, sent, released };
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
    assertEquals(logged, ["credit_80:2027-01-27"]);
    assertEquals(sent.length, 1);
    assertStringIncludes(sent[0], "81%");
    assertStringIncludes(sent[0], "27.1");
  });

  it("warns once per threshold in a billing cycle, and again in the next", async () => {
    const thisCycle = world(["credit_80:2027-01-27"]);
    await checkElevenLabsCredit(thisCycle.db, "key", account(812), NOON);
    assertEquals(thisCycle.sent, []);
    await checkElevenLabsCredit(thisCycle.db, "key", account(960), NOON);
    assertEquals(thisCycle.sent.length, 1);

    const lastCycle = world(["credit_80:2026-12-27"]);
    await checkElevenLabsCredit(lastCycle.db, "key", account(812), NOON);
    assertEquals(lastCycle.sent.length, 1);
  });

  it("sends one alert when two runs overlap", async () => {
    const { db, sent } = world();
    const run = () => checkElevenLabsCredit(db, "key", account(812), NOON);
    await Promise.all([run(), run()]);
    assertEquals(sent.length, 1);
  });

  it("tries again only when the database refused the message", async () => {
    for (const [code, expected] of [
      ["P0001", ["credit_80:2027-01-27"]],
      [undefined, []],
    ] as const) {
      const { db, released } = world([], {
        notify: { message: "down", code },
      });
      await withConsoleErrors(() =>
        checkElevenLabsCredit(db, "key", account(812), NOON),
      );
      assertEquals(released, [...expected]);
    }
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
    const { db, sent } = world([], { log: "down" });
    const { logged } = await withConsoleErrors(() =>
      checkElevenLabsCredit(db, "key", account(812), NOON),
    );
    assertEquals(sent, []);
    assertStringIncludes(logged, "elevenlabs alert log failed");
  });
});
