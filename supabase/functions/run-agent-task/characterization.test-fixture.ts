// Scenarios for handler.characterization.test.ts: finished tasks, agent runs
// (run counts, outputs, tool counts, WhatsApp notify targets, batches), run
// failures, agent lookup, reminders, campaign shutdown jobs and bad requests.
// deno-lint-ignore-file no-explicit-any
import type { Scenario } from "./characterization-network.test-fixture.ts";

import {
  agentData,
  aiResults,
  baseTask,
  notify,
  outs,
} from "./characterization-data.test-fixture.ts";
import { addOtherScenarios } from "./characterization-other.test-fixture.ts";

export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  const add = (name: string, s: Omit<Scenario, "name">) =>
    out.push({ name, ...s });
  for (const status of ["completed", "failed", "running"]) {
    add(`status ${status}`, { task: baseTask({ status }), data: agentData });
  }
  for (const rc of [0, 3, 4, 8, 9]) {
    for (const [oi, o] of outs.entries()) {
      for (const tools of [1, 25]) {
        const nt = [
          null,
          notify(),
          notify({ automation_id: null }),
          notify({ chat_id: "" }),
          notify({ chat_id: "1203630@g.us", is_group: true }),
        ];
        nt.forEach((n, ni) => {
          const result = n
            ? {
                notify: n,
                conversation_history: rc
                  ? [{ role: "user", content: "a" }]
                  : [],
                total_tool_calls: 3,
                tool_log: [{ z: 1 }],
              }
            : null;
          const task = baseTask({
            run_count: rc,
            result,
            task_mode: rc % 2 ? "sales" : "agent",
            engine_model: rc ? "m" : null,
            task_skills: rc ? ["s"] : [],
          });
          add(`run rc${rc} out${oi} t${tools} n${ni}`, {
            task,
            data: agentData,
            fn: { "run-ai-agent": aiResults(o, tools) },
          });
        });
        const batchTask = baseTask({
          run_count: rc,
          batch_id: "b1",
          is_dangerous: true,
          result: { notify: notify() },
        });
        const batchRows = (u: URL) =>
          u.searchParams.get("batch_id")
            ? [
                {
                  id: "x",
                  title: "a",
                  status: "completed",
                  result: { final_output: "o" },
                },
                {
                  id: "y",
                  title: "b",
                  status: "failed",
                  result: { error: "e" },
                },
              ]
            : [batchTask];
        add(`run batch rc${rc} out${oi} t${tools}`, {
          task: batchTask,
          data: { ...agentData, "GET agent_tasks": batchRows },
          fn: { "run-ai-agent": aiResults(o, tools) },
        });
      }
    }
  }
  addOtherScenarios(add);
  return out;
}
