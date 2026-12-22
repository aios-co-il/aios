import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executeCompleteTaskStep } from "./complete-task-step.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

describe("task step activity attribution", () => {
  const user = "22222222-2222-4222-8222-222222222222";
  for (const userId of [user, null, "system"]) {
    it(`records and completes a step for ${userId ?? "a null user"}`, async () => {
      const actorUserId = userId === user ? user : null;
      const fixture = executorClient(
        [{ id: "task" }, null, { id: "task" }],
        200,
        { userId, actorUserId },
      );

      const result = await executeCompleteTaskStep(
        { task_id: "task", step_description: "Finished", mark_complete: true },
        fixture.context,
      );

      assertEquals(result, { success: true, task_id: "task", completed: true });
      assertEquals(
        fixture.calls.map((call) => call.method),
        ["GET", "POST", "PATCH"],
      );
      assertEquals(fixture.calls[1].body, {
        task_id: "task",
        user_id: actorUserId,
        content: "Finished",
        update_type: "agent_action",
      });
      for (const call of [fixture.calls[0], fixture.calls[2]]) {
        assertEquals(
          new URL(call.url).searchParams.get("tenant_id"),
          "in.(t1,shared)",
        );
      }
    });
  }

  it('does not mark the task complete when mark_complete is "false"', async () => {
    const fixture = executorClient([{ id: "task" }, null], 200, {
      userId: user,
      actorUserId: user,
    });
    const route = bindToolRoute(executeCompleteTaskStep);

    const result = await route(
      {
        task_id: "task",
        step_description: "Still in progress",
        mark_complete: "false",
      },
      fixture.context,
      async () => undefined,
    );

    assertEquals(result, {
      success: true,
      task_id: "task",
      completed: false,
    });
    assertEquals(
      fixture.calls.map((call) => call.method),
      ["GET", "POST"],
    );
  });
});
