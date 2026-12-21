import { assertEquals } from "jsr:@std/assert@1";
import { createAutomation } from "./create-automation.ts";
import { withApproval } from "./input.test-fixture.ts";

Deno.test(
  "approved flow retains explicit actions and serializes structured labels",
  async () => {
    await withApproval(
      {
        name: "Flow",
        trigger_type: "manual_command",
        steps: [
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
          ["trigger", "action"],
        );
        assertEquals(
          rows.map((row) => row.tenant_id),
          Array(2).fill("tenant-1"),
        );
        assertEquals(rows[1].configuration, { "0": "retained" });
        assertEquals(rows[1].label, '{"he":"step"}');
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

Deno.test(
  "malformed create steps fail before any automation write",
  async () => {
    for (const step of [null, "legacy", 42, false, []]) {
      await withApproval(
        { name: "Flow", trigger_type: "manual_command", steps: [step] },
        async (run, db) => {
          const response = await createAutomation(run);

          assertEquals(response.status, 400);
          assertEquals(await response.json(), { error: "invalid_steps" });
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
