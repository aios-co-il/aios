import { assertEquals } from "jsr:@std/assert@1";
import { createOneTimeIncome } from "./incomes.ts";
import { withApproval } from "./input.test-fixture.ts";

Deno.test(
  "approved structured accounting notes are stored as JSON text",
  async () => {
    await withApproval(
      {
        client_id: "client-1",
        product_name: "Service",
        amount: 10,
        payment_month: "2026-12",
        notes: { reference: [1, false] },
      },
      async (run, db) => {
        await createOneTimeIncome(run);
        const write = db.calls.find((call) =>
          call.url.pathname.endsWith("/one_time_incomes"),
        );
        assertEquals(write?.body, {
          tenant_id: "tenant-1",
          client_id: "client-1",
          product_name: "Service",
          amount: 10,
          payment_month: "2026-12",
          notes: '{"reference":[1,false]}',
          created_by: "owner-1",
        });
      },
    );
  },
);
