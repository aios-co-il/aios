// The failure, agent lookup, reminder, campaign shutdown and bad-request
// scenarios of handler.characterization.test.ts.
import type { Scenario } from "./characterization-network.test-fixture.ts";
import {
  agentData,
  baseTask,
  notify,
  shutdownJob,
} from "./characterization-data.test-fixture.ts";

type Add = (name: string, s: Omit<Scenario, "name">) => void;

/** Adds the scenarios that are not plain agent runs. */
export function addOtherScenarios(add: Add): void {
  for (const rc of [0, 3, 4, 5]) {
    add(`ai fail rc${rc}`, {
      task: baseTask({ run_count: rc }),
      data: agentData,
      fn: { "run-ai-agent": { s: 500, b: "boom".repeat(300) } },
    });
    add(`ai fail batch rc${rc}`, {
      task: baseTask({
        run_count: rc,
        batch_id: "b1",
        result: { notify: notify() },
      }),
      data: agentData,
      fn: { "run-ai-agent": { s: 500, b: "err" } },
    });
    add(`ai throws rc${rc}`, {
      task: baseTask({ run_count: rc }),
      data: agentData,
      fn: { "run-ai-agent": { throw: true } },
    });
  }
  add("no agent", { task: baseTask(), data: {} });
  add("fallback agent", {
    task: baseTask(),
    data: {
      "GET ai_agents": (u: URL) =>
        u.searchParams.get("active") ? [{ id: "ag2" }] : [],
    },
  });
  add("no agent dangerous", {
    task: baseTask({ batch_id: "b", is_dangerous: true }),
    data: {},
  });
  const reminderTargets = [
    notify(),
    notify({ automation_id: null }),
    notify({ chat_id: null }),
    notify({ is_group: true, chat_id: "1203630@g.us" }),
    notify({ tenant_id: null }),
  ];
  for (const n of reminderTargets) {
    for (const fnr of [
      { s: 200, b: { success: true } },
      { s: 500, b: { error: "x" } },
    ]) {
      add(`reminder ${JSON.stringify(n).length} ${fnr.s}`, {
        task: baseTask({
          result: {
            reminder_delivery: { message: "תזכורת ".repeat(300) },
            notify: n,
          },
        }),
        data: agentData,
        fn: { "send-manus-wa-message": fnr, "green-api-send": fnr },
      });
    }
  }
  for (const rc of [0, 1, 2]) {
    for (const nd of [true, false]) {
      add(`shutdown rc${rc} nd${nd}`, {
        task: shutdownJob(rc, nd),
        data: agentData,
      });
      add(`shutdown fail rc${rc} nd${nd}`, {
        task: shutdownJob(rc, nd),
        data: agentData,
        fail: ["GET clients", "GET crm_tables", "GET facebook_campaigns"],
      });
    }
  }
  add("brief shutdown", {
    task: baseTask({
      title: "כיבוי קמפיינים ללקוח בינת",
      description: "כיבוי כל הקמפיינים של בינת",
    }),
    data: agentData,
  });
  add("not found", { task: null, data: { "GET agent_tasks": [] } });
  add("no task id", { task: baseTask(), body: {} });
  add("bad json", { task: baseTask(), rawBody: "{" });
  add("no auth", { task: baseTask(), noAuth: true });
  add("user auth", { task: baseTask(), user: true, data: agentData });
  add("options", { task: baseTask(), options: true });
}
