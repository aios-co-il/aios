import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executeAddGoalBlocker } from "./add-goal-blocker.ts";
import { executeAddGoalMilestone } from "./add-goal-milestone.ts";
import { executeAttachDevTaskSession } from "./attach-dev-task-session.ts";
import { executeCreateAgent } from "./create-agent.ts";
import { executeCreateExecutionGoal } from "./create-execution-goal.ts";
import { executeDelegateToSubagent } from "./delegate-to-subagent.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeListUpdates } from "./list-updates.ts";
import { executeToggleIntegration } from "./toggle-integration.ts";
import { executeUpdateSkill } from "./update-skill.ts";

Deno.test(
  "goal and admin routes reject malformed fields before querying",
  async (t) => {
    const cases = [
      [bindToolRoute(executeAddGoalBlocker), { goal_id: "goal", title: {} }],
      [
        bindToolRoute(executeAddGoalMilestone),
        { goal_id: 42, title: "Launch" },
      ],
      [
        bindToolRoute(executeAttachDevTaskSession),
        { dev_task_id: "task", cursor_session_id: 42 },
      ],
      [bindToolRoute(executeCreateAgent), { name: "Agent" }],
      [
        bindToolRoute(executeCreateExecutionGoal),
        {
          title: "Launch",
          milestones: [{ title: "First" }, { description: 7 }],
        },
      ],
      [
        bindToolRoute(executeCreateExecutionGoal),
        { title: "Launch", constraints: ["no production writes"] },
      ],
      [
        bindToolRoute(executeCreateExecutionGoal),
        { title: "Launch", scope: "invalid" },
      ],
      [bindToolRoute(executeDelegateToSubagent), { title: 42, prompt: "Run" }],
      [
        bindToolRoute(executeToggleIntegration),
        { integration_id: "integration" },
      ],
      [bindToolRoute(executeUpdateSkill), { skill_id: "skill" }],
      [
        bindToolRoute(executeUpdateSkill),
        { skill_id: "skill", body: "Steps", description: 42 },
      ],
      [
        bindToolRoute(executeUpdateSkill),
        { skill_id: "skill", body: "Steps", change_note: {} },
      ],
    ] as const;

    for (const [route, args] of cases) {
      await t.step(JSON.stringify(args), async () => {
        const fixture = executorClient(() => []);

        await assertRejects(async () => {
          await route(args, fixture.context, async () => undefined);
        }, Error);
        assertEquals(fixture.calls, []);
      });
    }
  },
);

Deno.test("list updates preserves quoted zero for leads", async () => {
  const fixture = executorClient([[{ id: "lead" }], []]);

  await bindToolRoute(executeListUpdates)(
    { entity_type: "lead", entity_id: "lead", limit: "0" },
    fixture.context,
    async () => undefined,
  );

  assertEquals(new URL(fixture.calls[1].url).searchParams.get("limit"), "0");
});

Deno.test("toggle integration accepts false and quoted false", async () => {
  for (const is_active of [false, "false"]) {
    const fixture = executorClient(() => ({
      id: "integration",
      is_active: false,
    }));

    await bindToolRoute(executeToggleIntegration)(
      { integration_id: "integration", is_active },
      fixture.context,
      async () => undefined,
    );

    assertEquals(fixture.calls[0].body, { is_active: false });
  }
});
