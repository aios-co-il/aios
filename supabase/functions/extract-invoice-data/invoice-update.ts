import type { Database } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Extracted } from "./ask-openai.ts";

type InvoiceUpdate = Database["public"]["Tables"]["invoice_uploads"]["Update"];

/** The row update for a processed invoice, with a supplier linked by name when one matches. */
export async function extractedUpdate(
  admin: DbClient,
  tenantId: string,
  extracted: Extracted,
): Promise<InvoiceUpdate> {
  const update: InvoiceUpdate = {
    status: "processed",
    raw_extraction: extracted,
    vendor_name: extracted.vendor_name ?? null,
    invoice_number: extracted.invoice_number ?? null,
    invoice_date: extracted.invoice_date ?? null,
    total_amount: extracted.total_amount ?? null,
    vat_amount: extracted.vat_amount ?? null,
    currency: extracted.currency ?? "ILS",
    description: extracted.description ?? extracted.suggested_category ?? null,
    error_message: null,
  };

  if (extracted.vendor_name) {
    const supplierId = await supplierByName(
      admin,
      tenantId,
      extracted.vendor_name,
    );
    if (supplierId) {
      update.supplier_id = supplierId;
    }
  }
  return update;
}

/** Writes the processed fields; a failed write is thrown. */
export async function saveExtraction(
  admin: DbClient,
  invoiceId: string,
  update: InvoiceUpdate,
) {
  const { error: updErr } = await admin
    .from("invoice_uploads")
    .update(update)
    .eq("id", invoiceId);
  if (updErr) {
    throw updErr;
  }
}

/** The tenant supplier whose name contains, or is contained in, the vendor name. */
async function supplierByName(
  admin: DbClient,
  tenantId: string,
  vendorName: string,
): Promise<string | undefined> {
  const { data: suppliers } = await admin
    .from("suppliers")
    .select("id, name")
    .eq("tenant_id", tenantId);
  const lower = vendorName.toLowerCase();
  const hit = suppliers?.find(
    (s) =>
      s.name &&
      (s.name.toLowerCase().includes(lower) ||
        lower.includes(s.name.toLowerCase())),
  );
  return hit?.id;
}
