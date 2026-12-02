import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeCreateFinanceEntry } from "./create-finance-entry.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "finance creation stays disabled without a database write (AIO-703)",
  async () => {
    const fixture = executorClient([]);
    await assertRejects(
      () =>
        executeCreateFinanceEntry(
          { amount: 42, type: "expense", description: "Supplies" },
          fixture.context,
        ),
      Error,
      "create_finance_entry is unavailable",
    );
    assertEquals(fixture.calls, []);
  },
);
