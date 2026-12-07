import { z } from "npm:zod@3.25.76";
import type { ExtractedInvoice } from "./extract.ts";

const extractedSchema = z.object({
  is_invoice: z.boolean().catch(true),
  supplier_name: z.string().trim().min(1).nullish().catch(null),
  supplier_category: z.string().trim().min(1).nullish().catch(null),
  invoice_name: z.string().trim().min(1).nullish().catch(null),
  invoice_number: z.string().trim().min(1).nullish().catch(null),
  total_amount: z.number().finite().nullish().catch(null),
  vat_amount: z.number().finite().nullish().catch(null),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/)
    .nullish()
    .catch(null),
  invoice_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullish()
    .catch(null),
});

/** The model's JSON answer as an ExtractedInvoice; null when it is not JSON. */
export function parseExtraction(content: unknown): ExtractedInvoice | null {
  if (typeof content !== "string") {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    console.warn("[supplier-invoice-intake] extraction answer is not JSON");
    return null;
  }
  const parsed = extractedSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn(
      "[supplier-invoice-intake] extraction answer is not an object",
    );
    return null;
  }
  const value = parsed.data;

  return {
    isInvoice: value.is_invoice,
    supplierName: value.supplier_name ?? null,
    supplierCategory: value.supplier_category ?? null,
    invoiceName: value.invoice_name ?? null,
    invoiceNumber: value.invoice_number ?? null,
    totalAmount: value.total_amount ?? null,
    vatAmount: value.vat_amount ?? null,
    currency: value.currency?.toUpperCase() ?? null,
    invoiceDate: value.invoice_date ?? null,
  };
}
