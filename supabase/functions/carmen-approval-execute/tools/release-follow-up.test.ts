import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import type { ApprovalRun } from "../run.ts";
import { releaseFollowUp } from "./release-follow-up.ts";

const RUN_ID = "11111111-1111-4111-8111-111111111111";

type Update = {
  table: string;
  values: Record<string, unknown>;
  filters: Record<string, unknown>;
};

/** Approves a row naming `delayedRunId`; the run's update answers `released`, the search for a newer wait `newer`. */
async function approve(
  delayedRunId: unknown,
  released: {
    data: Array<{ id: string }> | null;
    error: { code: string } | null;
  },
  newer: Array<{ id: string }> = [],
) {
  const held = {
    automation_id: "auto-1",
    delay_step_id: "delay",
    entity_id: "lead-1",
    created_at: "2026-12-20T09:00:00Z",
  };
  const updates: Array<Update> = [];
  const supabase = {
    from(table: string) {
      const update: Update = { table, values: {}, filters: {} };
      const query = {
        update(values: Record<string, unknown>) {
          update.values = values;
          updates.push(update);
          return query;
        },
        eq(column: string, value: unknown) {
          update.filters[column] = value;
          return query;
        },
        select: (columns: string) =>
          "status" in update.values
            ? Promise.resolve(released)
            : Object.assign(query, { columns }),
        gt: () => query,
        limit: () => Promise.resolve({ data: newer, error: null }),
        maybeSingle: () => Promise.resolve({ data: held, error: null }),
        then: (done: (answer: { error: null }) => unknown) =>
          Promise.resolve({ error: null }).then(done),
      };
      return query;
    },
  };
  const response = await releaseFollowUp({
    supabase,
    row: {
      id: "approval",
      tenant_id: "tenant-1",
      tool_input: { delayed_run_id: delayedRunId },
    },
    approvalId: "approval",
    approvedBy: "user-1",
  } as unknown as ApprovalRun);
  return { status: response.status, updates };
}

describe("releaseFollowUp", () => {
  it("sends the org's held run back to the worker, approved", async () => {
    const { status, updates } = await approve(RUN_ID, {
      data: [{ id: RUN_ID }],
      error: null,
    });
    const [run, approval] = updates;

    assertEquals(status, 200);
    assertEquals(run.table, "automation_delayed_runs");
    assertEquals(run.filters, {
      id: RUN_ID,
      tenant_id: "tenant-1",
      status: "awaiting_approval",
    });
    assertEquals(run.values.status, "waiting");
    assertEquals(typeof run.values.approved_at, "string");
    assertEquals(approval.values.status, "executed");
  });

  it("fails when the run no longer waits or the lead started over", async () => {
    const gone = await approve(RUN_ID, { data: [], error: null });
    const restarted = await approve(RUN_ID, {
      data: null,
      error: { code: "23505" },
    });

    for (const { status, updates } of [gone, restarted]) {
      assertEquals(status, 400);
      assertEquals(updates[1].values.status, "failed");
    }
  });

  it("refuses a run whose lead reached the step again, also after that wait ended", async () => {
    const { status, updates } = await approve(
      RUN_ID,
      { data: [{ id: RUN_ID }], error: null },
      [{ id: "newer" }],
    );

    assertEquals(status, 400);
    assertEquals(
      updates.map((update) => [update.table, update.values.status]),
      [["agent_approval_queue", "failed"]],
    );
  });

  it("refuses a row that names no run", async () => {
    const { status, updates } = await approve("x", { data: [], error: null });

    assertEquals(status, 400);
    assertEquals(
      updates.map((update) => update.table),
      ["agent_approval_queue"],
    );
  });
});
