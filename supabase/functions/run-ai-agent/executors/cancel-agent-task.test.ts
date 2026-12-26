import { describe, it } from "jsr:@std/testing/bdd";
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeCancelAgentTask } from "./cancel-agent-task.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const TASK_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

describe("cancel_agent_task", () => {
  it("disables only the caller's own task in their org", async () => {
    const fixture = executorClient(
      [{ id: TASK_ID, title: "לשתות מים", status: "pending" }],
      200,
      {
        actorUserId: USER_ID,
      },
    );

    const result = await executeCancelAgentTask(
      { agent_task_id: TASK_ID },
      fixture.context,
    );

    assertEquals(result, {
      success: true,
      cancelled_id: TASK_ID,
      title: "לשתות מים",
      run_in_progress: false,
    });
    assertEquals(fixture.calls.length, 1);
    const [call] = fixture.calls;
    assertEquals(call.method, "PATCH");
    assertEquals(call.body, { enabled: false });
    const query = new URL(call.url).searchParams;
    assertEquals(query.get("id"), `eq.${TASK_ID}`);
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.get("created_by"), `eq.${USER_ID}`);
    assertEquals(query.get("enabled"), "eq.true");
    assertEquals(
      query.get("or"),
      "(status.eq.pending,schedule_type.eq.recurring)",
    );
  });

  it("says when a recurring task's run had already started", async () => {
    const fixture = executorClient(
      [{ id: TASK_ID, title: "סיכום בוקר", status: "running" }],
      200,
      { actorUserId: USER_ID },
    );

    const result = await executeCancelAgentTask(
      { agent_task_id: TASK_ID },
      fixture.context,
    );

    assert("success" in result && result.run_in_progress);
  });

  it("says nothing was cancelled when no row matched", async () => {
    const noRows = new Response(
      JSON.stringify({
        code: "PGRST116",
        details: "The result contains 0 rows",
      }),
      { status: 406 },
    );
    const fixture = executorClient([noRows], 200, { actorUserId: USER_ID });

    const result = await executeCancelAgentTask(
      { agent_task_id: TASK_ID },
      fixture.context,
    );

    assert("error" in result);
  });

  it("cancels nothing for an unknown caller", async () => {
    const fixture = executorClient([]);

    const result = await executeCancelAgentTask(
      { agent_task_id: TASK_ID },
      fixture.context,
    );

    assert("error" in result);
    assertEquals(fixture.calls, []);
  });

  it("refuses a title in place of the id", async () => {
    const fixture = executorClient([], 200, { actorUserId: USER_ID });

    await assertRejects(() =>
      executeCancelAgentTask({ agent_task_id: "לשתות מים" }, fixture.context),
    );
    assertEquals(fixture.calls, []);
  });
});
