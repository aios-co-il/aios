import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executorClient } from "../run-ai-agent/executors/executor-client.test-fixture.ts";
import { claimOneTimeTask, claimRecurringTask } from "./claim.ts";

const NOW = "2026-12-26T08:00:00.000Z";
const NEXT = "2026-12-27T08:00:00.000Z";

describe("claiming a due task", () => {
  it("takes a one-time task only while it is still enabled", async () => {
    const fixture = executorClient([{ id: "task" }]);

    const { data } = await claimOneTimeTask(
      fixture.context.supabase,
      "task",
      NOW,
    );

    assertEquals(data, { id: "task" });
    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("id"), "eq.task");
    assertEquals(query.get("enabled"), "eq.true");
    assertEquals(query.get("last_run"), "is.null");
    assertEquals(fixture.calls[0].body, { last_run: NOW, status: "running" });
  });

  it("takes a recurring occurrence only while the task is still enabled", async () => {
    const fixture = executorClient([{ id: "task" }]);

    await claimRecurringTask(
      fixture.context.supabase,
      { id: "task", next_run: NOW },
      { nowIso: NOW, nextRun: NEXT, result: null },
    );

    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("id"), "eq.task");
    assertEquals(query.get("enabled"), "eq.true");
    assertEquals(query.get("next_run"), `eq.${NOW}`);
    assertEquals(fixture.calls[0].body, {
      status: "running",
      last_run: NOW,
      next_run: NEXT,
      run_count: 0,
      started_at: NOW,
      completed_at: null,
      result: null,
    });
  });
});
