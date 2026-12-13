import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeCreateOnboarding } from "./create-onboarding.ts";
import { executeCreateSalesPerson } from "./create-sales-person.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "onboarding creation stays disabled without a database write (AIO-703)",
  async () => {
    const fixture = executorClient([]);
    await assertRejects(
      () =>
        executeCreateOnboarding(
          { title: "Onboarding", client_id: "client" },
          fixture.context,
        ),
      Error,
      "create_onboarding is unavailable",
    );
    assertEquals(fixture.calls, []);
  },
);

Deno.test(
  "sales person creation stays disabled without a database write (AIO-703)",
  async () => {
    const fixture = executorClient([]);
    await assertRejects(
      () =>
        executeCreateSalesPerson(
          { full_name: "Sales Person" },
          fixture.context,
        ),
      Error,
      "create_sales_person is unavailable",
    );
    assertEquals(fixture.calls, []);
  },
);
