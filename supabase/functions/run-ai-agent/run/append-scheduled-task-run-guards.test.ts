import {
  assertEquals,
  assertNotMatch,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { appendScheduledTaskRunGuards } from "./append-scheduled-task-run-guards.ts";
import { buildRunBasePrompt } from "./build-run-base-prompt.ts";
import { runningAgentTaskIdFrom } from "./running-agent-task-id.ts";
import type { RunState } from "./state.ts";

const TASK_ID = "aff8c9c1-0000-4000-8000-000000000001";

function taskRun(
  surface: string,
  authKind: string,
  agentTaskId?: string,
): RunState {
  return {
    input: {
      surface,
      bodyJson: { agent_task_id: agentTaskId },
      request: { authKind },
    },
    systemPrompt: "base",
  } as unknown as RunState;
}

Deno.test(
  "runningAgentTaskIdFrom trusts only a UUID from a service call",
  () => {
    function id(authKind: string, agentTaskId?: string) {
      return runningAgentTaskIdFrom(
        taskRun("task", authKind, agentTaskId).input,
      );
    }
    assertEquals(id("service", ` ${TASK_ID} `), TASK_ID);
    assertEquals(id("user", TASK_ID), null);
    assertEquals(id("service", "abc-123"), null);
    assertEquals(id("service"), null);
  },
);

Deno.test("a scheduled run gets the no-clone rule with its task id", () => {
  const run = taskRun("task", "service", TASK_ID);
  appendScheduledTaskRunGuards(run);
  assertStringIncludes(run.systemPrompt, TASK_ID);
  assertStringIncludes(run.systemPrompt, "create_agent_task");
  assertNotMatch(run.systemPrompt, /כלי עדכון/);
});

Deno.test(
  "an app run-now (task surface, user JWT, no id) still gets the rule",
  () => {
    const run = taskRun("task", "user");
    appendScheduledTaskRunGuards(run);
    assertStringIncludes(run.systemPrompt, "create_agent_task");
    assertNotMatch(run.systemPrompt, /מזהה/);
  },
);

Deno.test("other surfaces are unchanged", () => {
  const run = taskRun("chat", "user", TASK_ID);
  appendScheduledTaskRunGuards(run);
  assertEquals(run.systemPrompt, "base");
});

Deno.test("the v2 prompt keeps the no-clone rule", async () => {
  const run = {
    ...taskRun("task", "service", TASK_ID),
    agent: { name: "Carmen", metadata: { prompt_version: "v2" } },
    sharedAgencies: [],
    leadsByStatus: {},
    leadsData: { data: [] },
    clientsData: { count: 0 },
    tasksData: { count: 0 },
    memoryRes: { data: [] },
    callerManagedAgencyIds: [],
  } as unknown as RunState;
  await buildRunBasePrompt(run);
  assertNotMatch(run.systemPrompt, /^base$/);
  assertStringIncludes(run.systemPrompt, `(מזהה ${TASK_ID})`);
});
