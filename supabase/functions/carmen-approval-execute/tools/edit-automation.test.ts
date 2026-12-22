import { assertEquals } from "jsr:@std/assert@1";
import { editAutomation } from "./edit-automation.ts";
import { withApproval } from "./input.test-fixture.ts";

Deno.test(
  "unsupported edit trigger fails without modifying or deleting the tenant flow",
  async () => {
    await withApproval(
      {
        automation_id: "automation-1",
        trigger_type: "unsupported",
        steps: [{}],
      },
      async (run, db) => {
        const response = await editAutomation(run);
        assertEquals(response.status, 400);
        assertEquals(
          db.calls
            .filter((call) => call.method !== "GET")
            .map((call) => call.url.pathname),
          ["/rest/v1/agent_approval_queue"],
        );
        assertEquals(await response.json(), {
          success: false,
          result: { error: "invalid trigger_type" },
          approval_id: "approval-1",
        });
      },
    );
  },
);

Deno.test(
  "structured edit description reaches the tenant-scoped patch as JSON text",
  async () => {
    await withApproval(
      { automation_id: "automation-1", description: { he: "description" } },
      async (run, db) => {
        assertEquals((await editAutomation(run)).status, 200);
        const patch = db.calls.find(
          (call) =>
            call.method === "PATCH" &&
            call.url.pathname.endsWith("/automations"),
        );
        assertEquals(patch?.body, { description: '{"he":"description"}' });
        assertEquals(patch?.url.searchParams.get("tenant_id"), "eq.tenant-1");
      },
    );
  },
);

Deno.test(
  "malformed edit steps fail before patching or deleting an active flow",
  async () => {
    for (const step of [null, "legacy", 42, false, []]) {
      await withApproval(
        { automation_id: "automation-1", name: "Changed", steps: [step] },
        async (run, db) => {
          const response = await editAutomation(run);

          assertEquals(response.status, 400);
          assertEquals(await response.json(), {
            success: false,
            result: { error: "invalid_steps" },
            approval_id: "approval-1",
          });
          assertEquals(
            db.calls
              .filter((call) => call.method !== "GET")
              .map((call) => call.url.pathname),
            ["/rest/v1/agent_approval_queue"],
          );
        },
      );
    }
  },
);
