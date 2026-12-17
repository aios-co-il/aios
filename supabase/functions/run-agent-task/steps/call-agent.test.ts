import { assert, assertStringIncludes } from "jsr:@std/assert@1";
import { commandTextFor } from "./call-agent.ts";
import type { TaskRun } from "../task-run.ts";

function runFixture(
  overrides: Partial<TaskRun["task"]> = {},
  checkpoint: TaskRun["checkpoint"] = {},
): TaskRun {
  return {
    taskId: "task-1",
    runCount: 1,
    checkpoint,
    startTime: Date.now(),
    supabase: {} as TaskRun["supabase"],
    task: {
      id: "task-1",
      tenant_id: "t1",
      agent_id: "agent",
      title: "Family Link",
      description: "בדוק קישור",
      schedule_type: "recurring",
      cron_expression: "30 7 * * *",
      ...overrides,
    } as TaskRun["task"],
  };
}

Deno.test(
  "commandTextFor tells Carmen not to recreate recurring tasks on first run",
  () => {
    const text = commandTextFor(runFixture());
    assertStringIncludes(text, "create_agent_task");
    assertStringIncludes(text, "בדוק קישור");
  },
);

Deno.test(
  "commandTextFor continues prior runs without the recurring guard",
  () => {
    const text = commandTextFor(
      runFixture(
        {},
        { conversation_history: [{ role: "user", content: "x" }] },
      ),
    );
    assert(!text.includes("אסור לקרוא ל-create_agent_task"));
    assertStringIncludes(text, "המשך");
  },
);
