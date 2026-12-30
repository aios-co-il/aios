import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { alertOnFailedTasks } from "./failed-tasks.ts";

const NOON = new Date("2026-12-28T10:00:00Z");
const NIGHT = new Date("2026-12-28T22:00:00Z");
const NO_CREDIT = {
  id: "t1",
  tenant_id: "org-1",
  title: "דופק שבועי",
  result: { error: "Your credit balance is too low" },
  tenants: { name: "ארגון א" },
};
const BROKEN = {
  id: "t2",
  tenant_id: "org-2",
  title: "דוח יומי",
  result: { error: "Agent not found" },
  tenants: { name: "ארגון ב" },
};

/** The two tables a run reads, recording what it logs, sends and releases. */
function world(stored: {
  failed?: Array<unknown>;
  told?: Array<{ tenant_id: string; account_id: string; alert_type: string }>;
  notifyError?: string;
}) {
  const logged: Array<Record<string, unknown>> = [];
  const sent: Array<string> = [];
  const filters: Array<string> = [];
  const released: Array<unknown> = [];
  function from(table: string) {
    let data: unknown =
      table === "agent_tasks" ? (stored.failed ?? []) : (stored.told ?? []);
    let deleting = false;
    const query: Record<string, unknown> = {
      insert: (rows: Array<Record<string, unknown>>) => {
        logged.push(...rows);
        data = rows.map((_, i) => ({ id: `log-${i}` }));
        return query;
      },
      delete: () => {
        deleting = true;
        return query;
      },
      in: (_column: string, ids: Array<unknown>) => {
        if (deleting) {
          released.push(...ids);
        }
        return query;
      },
      select: () => query,
      order: () => query,
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve({ data, error: null }).then(done),
    };
    for (const step of ["eq", "gte"]) {
      query[step] = (column: string, value: unknown) => {
        filters.push(`${table}.${column}.${step}.${value}`);
        return query;
      };
    }
    return query;
  }
  function rpc(_name: string, args: { p_message: string }) {
    sent.push(args.p_message);
    const error = stored.notifyError ? { message: stored.notifyError } : null;
    return Promise.resolve({ error });
  }
  return { db: { from, rpc } as never, logged, sent, filters, released };
}

describe("alertOnFailedTasks", () => {
  it("names every failed task with its org and cause in one message", async () => {
    const { db, logged, sent, filters } = world({
      failed: [NO_CREDIT, BROKEN],
    });
    await alertOnFailedTasks(db, NOON);
    assertEquals(sent.length, 1);
    assertStringIncludes(
      sent[0],
      'משימה "דופק שבועי" בארגון ארגון א: נגמר הקרדיט של ה-AI.',
    );
    assertStringIncludes(
      sent[0],
      'משימה "דוח יומי" בארגון ארגון ב: השגיאה שמורה במשימה.',
    );
    assertEquals(
      logged.map((row) => [row.tenant_id, row.account_id, row.alert_type]),
      [
        ["org-1", "t1", "failed_no_credit"],
        ["org-2", "t2", "failed"],
      ],
    );
    assertEquals(
      filters.includes("agent_tasks.completed_at.gte.2026-12-27T10:00:00.000Z"),
      true,
    );
  });

  it("does not repeat a task already told for the same cause", async () => {
    const { db, sent } = world({
      failed: [NO_CREDIT, BROKEN],
      told: [
        {
          tenant_id: "org-1",
          account_id: "t1",
          alert_type: "failed_no_credit",
        },
      ],
    });
    await alertOnFailedTasks(db, NOON);
    assertEquals(sent.length, 1);
    assertEquals(sent[0].includes("דופק שבועי"), false);
  });

  it("tells again when the cause changed", async () => {
    const { db, sent } = world({
      failed: [NO_CREDIT],
      told: [{ tenant_id: "org-1", account_id: "t1", alert_type: "failed" }],
    });
    await alertOnFailedTasks(db, NOON);
    assertEquals(sent.length, 1);
  });

  it("stays silent at night and when nothing failed", async () => {
    const night = world({ failed: [NO_CREDIT] });
    await alertOnFailedTasks(night.db, NIGHT);
    const quiet = world({});
    await alertOnFailedTasks(quiet.db, NOON);
    assertEquals([night.sent, quiet.sent], [[], []]);
  });

  it("takes the log back when the message was refused, so the next run tries again", async () => {
    const { db, released } = world({
      failed: [NO_CREDIT],
      notifyError: "no secret",
    });
    await alertOnFailedTasks(db, NOON);
    assertEquals(released, ["log-0"]);
  });
});
