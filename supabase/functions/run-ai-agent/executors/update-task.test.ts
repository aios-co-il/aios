import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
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

Deno.test("update_task throws when the before row lookup fails", async () => {
  const fixture = executorClient(
    [
      new Response(JSON.stringify({ message: "before lookup failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    ],
    200,
    MANAGER_SCOPE,
  );

  await assertRejects(() =>
    executeUpdateTask({ task_id: "task", title: "Updated" }, fixture.context),
  );
});

Deno.test(
  "update_task throws when the movedClient agency lookup fails",
  async () => {
    const beforeTask = {
      id: "task",
      title: "Task",
      due_date: null,
      due_time: null,
      duration_minutes: null,
      campaigner_id: null,
      google_calendar_event_id: null,
    };
    const fixture = executorClient(
      [
        beforeTask,
        new Response(JSON.stringify({ message: "client lookup failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      ],
      200,
      MANAGER_SCOPE,
    );

    await assertRejects(() =>
      executeUpdateTask(
        { task_id: "task", client_id: "client-2" },
        fixture.context,
      ),
    );
  },
);

describe("executeUpdateTask linked id tenant checks", () => {
  const beforeTask = {
    id: "task",
    title: "Task",
    due_date: null,
    due_time: null,
    duration_minutes: null,
    campaigner_id: null,
    google_calendar_event_id: null,
  };

  for (const testCase of [
    {
      field: "client_id",
      table: "/rest/v1/clients",
      error: "Client not found in accessible tenants",
    },
    {
      field: "lead_id",
      table: "/rest/v1/leads",
      error: "Lead not found in accessible tenants",
    },
    {
      field: "campaigner_id",
      table: "/rest/v1/campaigners",
      error: "Campaigner not found in accessible tenants",
    },
  ] as const) {
    it(`rejects ${testCase.field} from another tenant before updating`, async () => {
      const fixture = executorClient([beforeTask, null], 200, MANAGER_SCOPE);

      await assertRejects(
        () =>
          executeUpdateTask(
            { task_id: "task", [testCase.field]: "other-tenant-id" },
            fixture.context,
          ),
        Error,
        testCase.error,
      );

      assertEquals(
        fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
        [
          ["GET", "/rest/v1/tasks"],
          ["GET", testCase.table],
        ],
      );
      assertEquals(
        new URL(fixture.calls[1].url).searchParams.get("tenant_id"),
        "in.(t1,shared)",
      );
    });
  }
});
