import { assertEquals } from "jsr:@std/assert@1";

import { executorClient } from "./executor-client.test-fixture.ts";
import { executeListSupplierInvoices } from "./list-supplier-invoices.ts";

Deno.test(
  "supplier invoices are the caller's tenant only, filtered by month and review, and count the ones to review",
  async () => {
    const rows = [
      { id: "a", needs_review: true },
      { id: "b", needs_review: false },
    ];
    const fixture = executorClient([rows]);
    const result = await executeListSupplierInvoices(
      { month: "2026-12", needs_review: false, limit: 500 },
      fixture.context,
    );

    assertEquals(result, { count: 2, needs_review_count: 1, invoices: rows });
    const url = new URL(fixture.calls[0].url);
    assertEquals(url.pathname, "/rest/v1/supplier_invoices");
    assertEquals(url.searchParams.get("tenant_id"), "eq.t1");
    assertEquals(url.searchParams.get("invoice_month"), "eq.2026-12");
    assertEquals(url.searchParams.get("needs_review"), "eq.false");
    assertEquals(url.searchParams.get("limit"), "100");
  },
);
