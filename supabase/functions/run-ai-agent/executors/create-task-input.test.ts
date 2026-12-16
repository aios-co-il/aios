import { bindToolRoute } from "../tool-execution/route.ts";
import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeCreateTask } from "./create-task.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "task input schema normalizes numeric title and quoted priority before insert",
  async () => {
    const fixture = executorClient(
      [{ agency_id: "agency" }, { id: "task", title: "7", status: "open" }],
      200,
      { callerCampaignerId: "campaigner" },
    );
    const route = bindToolRoute(executeCreateTask);

    await route(
      { title: 7, priority: "3", client_id: "client" },
      fixture.context,
      async () => undefined,
    );

    const payload = fixture.calls[1].body;
    assertEquals(payload, {
      title: "7",
      agency_id: "agency",
      campaigner_id: "campaigner",
      tenant_id: "t1",
      priority: 3,
      status: "open",
      task_type: "other",
      client_id: "client",
      lead_id: null,
      duration_minutes: null,
      created_by: null,
    });
  },
);

describe("task numeric defaults", () => {
  for (const priority of [undefined, "0", 0]) {
    it(`preserves ${JSON.stringify(priority)} through the creation route`, async () => {
      const fixture = executorClient(
        [
          { agency_id: "agency" },
          { id: "task", title: "Task", status: "open" },
        ],
        200,
        { callerCampaignerId: "campaigner" },
      );
      const route = bindToolRoute(executeCreateTask);

      await route(
        {
          title: "Task",
          client_id: "client",
          priority,
          duration_minutes: priority,
        },
        fixture.context,
        async () => undefined,
      );

      const body = fixture.calls.find((call) => call.method === "POST")?.body;
      assertEquals(
        body !== null && typeof body === "object" && "priority" in body
          ? body.priority
          : undefined,
        priority === undefined ? 5 : 0,
      );
      assertEquals(
        body !== null && typeof body === "object" && "duration_minutes" in body
          ? body.duration_minutes
          : undefined,
        priority === undefined ? null : 0,
      );
    });
  }
});
