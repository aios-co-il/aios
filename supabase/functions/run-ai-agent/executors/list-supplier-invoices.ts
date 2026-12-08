import type { ToolExecutionContext } from "../tool-context.ts";

type ListSupplierInvoicesArgs = {
  month?: string;
  needs_review?: boolean;
  limit?: number;
};

/**
 * list_supplier_invoices: the tenant's supplier invoices (from the daily Claude
 * import, the finance screen or uploads), newest first. needs_review marks the
 * ones the import could not read with confidence. Like list_invoice_uploads, it reads the
 * caller's own tenant only: a shared agency does not open its partner's books.
 */
export async function executeListSupplierInvoices(
  args: ListSupplierInvoicesArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId } = context;
  if (args.month && !/^\d{4}-\d{2}$/.test(args.month)) {
    return { error: `month must be YYYY-MM, got "${args.month}"` };
  }

  let query = supabase
    .from("supplier_invoices")
    .select(
      "id, invoice_name, invoice_number, invoice_date, invoice_month, invoice_amount, vat_amount, currency, needs_review, notes, created_at, suppliers(name)",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(Math.min(args.limit || 30, 100));
  if (args.month) {
    query = query.eq("invoice_month", args.month);
  }
  if (typeof args.needs_review === "boolean") {
    query = query.eq("needs_review", args.needs_review);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return {
    count: data.length,
    needs_review_count: data.filter((row) => row.needs_review).length,
    invoices: data,
  };
}
