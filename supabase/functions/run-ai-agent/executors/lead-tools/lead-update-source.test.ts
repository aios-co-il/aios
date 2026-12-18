import { leadToolRoute } from "../../tool-execution/lead-tool-route.ts";
import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executor-client.test-fixture.ts";

Deno.test(
  "lead update route accepts free-text source and distinguishes empty string from omission",
  async (t) => {
    for (const { label, args, expectedBody } of [
      {
        label: "preserves free-text source values",
        args: { lead_id: "lead", source: "FB" },
        expectedBody: { source: "FB" },
      },
      {
        label: "preserves explicit empty string source",
        args: { lead_id: "lead", source: "" },
        expectedBody: { source: "" },
      },
      {
        label: "omits source when not provided",
        args: { lead_id: "lead", notes: "Checked" },
        expectedBody: { notes: "Checked" },
      },
    ]) {
      await t.step(label, async () => {
        const fixture = executorClient([
          { id: "lead", company_name: "Existing", status: "new" },
        ]);

        const row = await leadToolRoute(args, {
          ...fixture.context,
          name: "update_lead",
        });

        assertEquals(row, {
          id: "lead",
          company_name: "Existing",
          status: "new",
        });
        assertEquals(fixture.calls[0].body, expectedBody);
        const query = new URL(fixture.calls[0].url).searchParams;
        assertEquals(query.get("id"), "eq.lead");
        assertEquals(query.get("tenant_id"), "in.(t1,shared)");
      });
    }
  },
);
