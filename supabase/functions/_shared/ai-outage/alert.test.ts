import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { withConsoleErrors } from "../testing/console-errors.ts";
import { alertNoWorkingAi } from "./alert.ts";

const NOON = new Date("2027-01-20T10:00:00Z");

describe("alertNoWorkingAi", () => {
  it("messages David with the org's name", async () => {
    const { db, sent } = world();
    await alertNoWorkingAi(db, "org-1", NOON);
    assertEquals(sent.length, 1);
    assertStringIncludes(sent[0], "Acme");
  });

  it("messages once a day per org", async () => {
    const { db, sent } = world();
    await alertNoWorkingAi(db, "org-1", NOON);
    await alertNoWorkingAi(db, "org-1", NOON);
    assertEquals(sent.length, 1);
    await alertNoWorkingAi(db, "org-2", NOON);
    assertEquals(sent.length, 2);
  });

  it("waits for the morning at night", async () => {
    const { db, sent, rows } = world();
    await alertNoWorkingAi(db, "org-1", new Date("2027-01-20T20:00:00Z"));
    assertEquals([sent, rows], [[], []]);
  });

  it("tries again after a message that was not sent", async () => {
    const { db, rows } = world({ notifyFails: true });
    await withConsoleErrors(() => alertNoWorkingAi(db, "org-1", NOON));
    assertEquals(rows, []);
  });

  it("sends nothing when the log cannot be read", async () => {
    const { db, sent } = world({ readFails: true });
    await withConsoleErrors(() => alertNoWorkingAi(db, "org-1", NOON));
    assertEquals(sent, []);
  });
});

/** An org called Acme and an alerts log, recording what is logged and sent. */
function world(fails: { notifyFails?: boolean; readFails?: boolean } = {}) {
  const rows: Array<{ id: string; tenant_id: string }> = [];
  const sent: Array<string> = [];
  const log = {
    select: () => filtered((found) => found),
    insert: (row: { tenant_id: string }) => {
      const added = { ...row, id: `row-${rows.length}` };
      rows.push(added);
      return {
        select: () => ({
          single: () => Promise.resolve({ data: added, error: null }),
        }),
      };
    },
    delete: () =>
      filtered((found) => {
        for (const row of found) {
          rows.splice(rows.indexOf(row), 1);
        }
        return null;
      }),
  };
  const org = { data: { name: "Acme" }, error: null };
  const tenants = {
    select: () => ({
      eq: () => ({ maybeSingle: () => Promise.resolve(org) }),
    }),
  };

  /** A query on the log that applies its tenant filter when awaited. */
  function filtered(finish: (found: typeof rows) => unknown) {
    let tenant = "";
    const query = {
      eq: (column: string, value: string) => {
        tenant = column === "tenant_id" ? value : tenant;
        return query;
      },
      gte: () => query,
      limit: () => query,
      then: (resolve: (reply: unknown) => void) =>
        resolve({
          data: finish(rows.filter((row) => row.tenant_id === tenant)),
          error: fails.readFails ? { message: "down" } : null,
        }),
    };
    return query;
  }

  const db = {
    from: (table: string) => (table === "tenants" ? tenants : log),
    rpc: (_name: string, args: { p_message: string }) => {
      sent.push(args.p_message);
      return Promise.resolve({
        error: fails.notifyFails ? { message: "down" } : null,
      });
    },
  } as never;
  return { db, rows, sent };
}
