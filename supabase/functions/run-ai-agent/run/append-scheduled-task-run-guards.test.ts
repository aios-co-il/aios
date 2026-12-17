import { assertStringIncludes } from "jsr:@std/assert@1";
import { appendScheduledTaskRunGuards } from "./append-scheduled-task-run-guards.ts";
import type { RunState } from "./state.ts";

Deno.test(
  "appendScheduledTaskRunGuards adds no-clone rules for task surface",
  () => {
    const run = {
      input: {
        surface: "task",
        bodyJson: { agent_task_id: "abc-123" },
      },
      systemPrompt: "base",
    } as RunState;
    appendScheduledTaskRunGuards(run);
    assertStringIncludes(run.systemPrompt, "abc-123");
    assertStringIncludes(run.systemPrompt, "create_agent_task");
  },
);
