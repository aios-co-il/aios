import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListInvoiceUploadsArgs = {
  status?: "pending" | "processed" | "linked" | "failed";
  limit?: number;
};

/** Preserves the existing list_invoice_uploads executor and side-effect order. */
export async function executeListInvoiceUploads(
  args: ListInvoiceUploadsArgs,
  context: ToolExecutionContext,
) {
  const input = listInvoiceUploadsInputSchema.parse(args);

  const { supabase, tenantId } = context;

  let q = supabase
    .from("invoice_uploads")
    .select(
      "id, vendor_name, invoice_number, invoice_date, total_amount, currency, status, supplier_id, client_id, finance_id, created_at, error_message",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(input.limit || 30);
  if (args.status) {
    q = q.eq("status", args.status);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return { count: data?.length || 0, invoices: data || [] };
}

/** Fields consumed by listInvoiceUploads; parse once before executing the tool. */
const listInvoiceUploadsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
