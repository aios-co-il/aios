import { assertEquals } from "jsr:@std/assert@1";
import { parseExtraction } from "./parse-extraction.ts";

Deno.test("the model's JSON becomes an extracted invoice", () => {
  const extracted = parseExtraction(
    JSON.stringify({
      is_invoice: true,
      supplier_name: "Ahrefs",
      supplier_category: "software",
      invoice_name: "Ahrefs Lite",
      invoice_number: "A-17",
      total_amount: 129,
      vat_amount: 0,
      currency: "usd",
      invoice_date: "2026-11-02",
    }),
  );

  assertEquals(extracted, {
    isInvoice: true,
    supplierName: "Ahrefs",
    supplierCategory: "software",
    invoiceName: "Ahrefs Lite",
    invoiceNumber: "A-17",
    totalAmount: 129,
    vatAmount: 0,
    currency: "USD",
    invoiceDate: "2026-11-02",
  });
});

Deno.test("fields of the wrong shape are dropped, not trusted", () => {
  const extracted = parseExtraction(
    JSON.stringify({
      total_amount: "₪100",
      invoice_date: "02/11/2026",
      currency: "shekel",
    }),
  );

  assertEquals(extracted?.totalAmount, null);
  assertEquals(extracted?.invoiceDate, null);
  assertEquals(extracted?.currency, null);
  assertEquals(extracted?.isInvoice, true);
});

Deno.test("an answer that is not JSON is no extraction", () => {
  assertEquals(parseExtraction("not json"), null);
  assertEquals(parseExtraction(null), null);
});
