import { assertEquals } from "jsr:@std/assert@1";
import { executeUpdateTask } from "./update-task.ts";
import { bindToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";

Deno.test(
  "task input schemas preserve explicit clears and a quoted zero priority",
  async () => {
    const task = { id: "task", title: "Task", status: "open", due_date: null };
    const fixture = executorClient([task, task], 200, MANAGER_SCOPE);
    const route = bindToolRoute(executeUpdateTask);

    await route(
      {
        task_id: "task",
        notes: null,
        due_date: null,
        duration_minutes: null,
        client_id: null,
        priority: "0",
      },
      fixture.context,
      async () => undefined,
    );

    assertEquals(
      fixture.calls.map((call) => call.method),
      ["GET", "PATCH"],
    );
    assertEquals(fixture.calls[1].body, {
      notes: null,
      due_date: null,
      duration_minutes: null,
      client_id: null,
      priority: 0,
    });
    assertEquals(
      new URL(fixture.calls[1].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
  },
);
