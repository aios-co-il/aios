import type { ExtractedInvoice } from "./extract.ts";
import { senderEmail, senderName } from "./gmail-messages.ts";
import type {
  ImportedInvoiceRow,
  InvoiceStore,
  MailboxDeps,
  MessageContext,
} from "./mailbox-types.ts";
import { matchSupplier, type Supplier } from "./suppliers.ts";

/** The row for one invoice of the message, creating its supplier when the tenant has none. */
export async function invoiceRow(
  deps: MailboxDeps,
  suppliers: Array<Supplier>,
  context: MessageContext,
  extracted: ExtractedInvoice | null,
  part: {
    partId: string;
    filePath: string | null;
    fileName: string | null;
    note: string | null;
  },
): Promise<ImportedInvoiceRow> {
  const supplier = await resolveSupplier(
    deps.store,
    suppliers,
    context,
    extracted,
  );
  const invoiceDate = extracted?.invoiceDate ?? context.emailDate;
  const amount = extracted?.totalAmount ?? null;
  const notes = [`נקלט אוטומטית מ-Gmail: ${context.subject}`, part.note]
    .filter(Boolean)
    .join("\n");

  return {
    supplier_id: supplier.id,
    invoice_name:
      extracted?.invoiceName ?? (context.subject || part.fileName || "חשבונית"),
    invoice_amount: amount ?? 0,
    invoice_date: invoiceDate,
    invoice_month: (invoiceDate ?? new Date().toISOString()).slice(0, 7),
    invoice_number: extracted?.invoiceNumber ?? null,
    vat_amount: extracted?.vatAmount ?? null,
    currency: extracted?.currency ?? null,
    file_path: part.filePath,
    file_name: part.fileName,
    ai_extracted: extracted !== null,
    needs_review: part.filePath === null || amount === null,
    notes,
    gmail_message_id: context.message.id,
    gmail_part_id: part.partId,
  };
}

/** The matching supplier, or a new one, which joins the list for the rest of the run. */
async function resolveSupplier(
  store: InvoiceStore,
  suppliers: Array<Supplier>,
  context: MessageContext,
  extracted: ExtractedInvoice | null,
): Promise<Supplier> {
  const match = matchSupplier(suppliers, {
    fromEmail: senderEmail(context.from),
    fromName: senderName(context.from),
    extractedName: extracted?.supplierName ?? null,
    extractedCategory: extracted?.supplierCategory ?? null,
  });
  if ("supplier" in match) {
    return match.supplier;
  }
  const created = await store.createSupplier(match.create);
  suppliers.push(created);

  return created;
}

/** Writes the row; when another run already wrote this part, removes the file just stored. */
export async function saveRow(
  store: InvoiceStore,
  row: ImportedInvoiceRow,
): Promise<ImportedInvoiceRow | null> {
  let inserted: boolean;
  try {
    inserted = await store.insertInvoice(row);
  } catch (error) {
    await removeStoredFile(store, row);
    throw error;
  }
  if (inserted) {
    return row;
  }
  await removeStoredFile(store, row);

  return null;
}

/** Removes the row's file, if it has one, after the row was not written. */
async function removeStoredFile(store: InvoiceStore, row: ImportedInvoiceRow) {
  if (row.file_path) {
    await store.removeFile(row.file_path);
  }
}
