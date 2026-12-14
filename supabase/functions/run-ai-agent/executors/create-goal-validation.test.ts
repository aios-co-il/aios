import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeCreateGoal } from "./create-goal.ts";

Deno.test(
  "create-goal rejects malformed parent_goal_id before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeCreateGoal);
    await assertRejects(
      async () => {
        await route(
          { title: "Goal", parent_goal_id: {} },
          fixture.context,
          async () => undefined,
        );
      },
      Error,
      "parent_goal_id",
    );
    assertEquals(fixture.calls, []);
  },
);
