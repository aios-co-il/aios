import { assertEquals } from "jsr:@std/assert@1";
import { createAutomation } from "./create-automation.ts";
import { withApproval } from "./input.test-fixture.ts";

Deno.test(
  "approved flow replaces malformed entries with default agent steps before inserting",
  async () => {
    await withApproval(
      {
        name: "Flow",
        trigger_type: "manual_command",
        steps: [
          null,
          "legacy",
          { type: "action", config: ["retained"], label: { he: "step" } },
        ],
      },
      async (run, db) => {
        const response = await createAutomation(run);
        assertEquals(response.status, 200);

        const write = db.calls.find((call) =>
          call.url.pathname.endsWith("/automation_flow_steps"),
        );
        const rows = write?.body;
        if (!Array.isArray(rows)) {
          throw new Error("No flow rows were inserted");
        }
        assertEquals(
          rows.map((row) => row.step_type),
          ["trigger", "agent", "agent", "action"],
        );
        assertEquals(
          rows.map((row) => row.tenant_id),
          Array(4).fill("tenant-1"),
        );
        assertEquals(rows[3].configuration, { "0": "retained" });
        assertEquals(rows[3].label, '{"he":"step"}');
      },
    );
  },
);

Deno.test(
  "unsupported create trigger fails the approval before any automation insert",
  async () => {
    await withApproval(
      { name: "Flow", trigger_type: "unsupported", steps: [{}] },
      async (run, db) => {
        const response = await createAutomation(run);
        assertEquals(response.status, 400);
        assertEquals(await response.json(), { error: "invalid_trigger_type" });
        assertEquals(
          db.calls.some((call) => call.url.pathname.endsWith("/automations")),
          false,
        );
      },
    );
  },
);
