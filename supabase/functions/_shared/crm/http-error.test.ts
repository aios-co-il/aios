import { assertEquals } from "jsr:@std/assert@1";
import * as tableRequests from "../../crm-tables/request.ts";
import * as recordRequests from "../../crm-records/request.ts";
import * as fieldRequests from "../../crm-fields/request.ts";

Deno.test(
  "unexpected CRM exceptions log details and return a generic JSON error",
  async (t) => {
    const logs: Array<Array<unknown>> = [];
    const original = console.error;
    console.error = recordError;
    const handlers = {
      tables: tableRequests.createHandler({
        userClient: fail,
        adminClient: fail,
      }),
      records: recordRequests.createHandler({
        userClient: fail,
        adminClient: fail,
      }),
      fields: fieldRequests.createHandler(fail),
    };

    try {
      for (const [name, handler] of Object.entries(handlers)) {
        await t.step(name, async () => {
          const response = await handler(new Request("https://crm.test/"));

          assertEquals(response.status, 500);
          assertEquals(
            response.headers.get("Content-Type"),
            "application/json",
          );
          assertEquals(await response.json(), { error: "CRM request failed" });
        });
      }

      assertEquals(logs.length, 3);
    } finally {
      console.error = original;
    }

    /** Record each handler's server log without disclosing the fake private detail to the test output. */
    function recordError(...args: Array<unknown>): void {
      logs.push(args);
    }
  },
);

/** Exercise the real handler's exception path before any provider request is made. */
function fail(): never {
  throw new Error("private provider SQL detail");
}
