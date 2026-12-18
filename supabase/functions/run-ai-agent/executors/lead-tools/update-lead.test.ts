import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { leadToolRoute } from "../../tool-execution/lead-tool-route.ts";
import { executorClient } from "../executor-client.test-fixture.ts";

Deno.test(
  "lead update rejects malformed company names before database access",
  async () => {
    const fixture = executorClient([
      { id: "lead", company_name: "Existing", status: "new" },
    ]);

    await assertRejects(
      async () => {
        await leadToolRoute(
          { lead_id: "lead", company_name: { bad: true } },
          { ...fixture.context, name: "update_lead" },
        );
      },
      Error,
      "company_name",
    );

    assertEquals(fixture.calls, []);
  },
);

Deno.test(
  "lead update preserves empty-string omission and stores valid company names as text",
  async () => {
    for (const [companyName, expectedBody] of [
      ["", {}],
      ["Acme", { company_name: "Acme" }],
      [123, { company_name: "123" }],
    ] as const) {
      const fixture = executorClient([
        { id: "lead", company_name: "Existing", status: "new" },
      ]);

      await leadToolRoute(
        { lead_id: "lead", company_name: companyName },
        { ...fixture.context, name: "update_lead" },
      );

      assertEquals(fixture.calls.length, 1);
      assertEquals(fixture.calls[0].body, expectedBody);
      const query = new URL(fixture.calls[0].url).searchParams;
      assertEquals(query.get("id"), "eq.lead");
      assertEquals(query.get("tenant_id"), "in.(t1,shared)");
    }
  },
);
