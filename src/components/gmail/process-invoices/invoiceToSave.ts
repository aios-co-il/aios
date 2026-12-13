import type { GmailInvoiceToSave } from "./saveGmailInvoices";
import type { InvoiceResult } from "./types";

/** The row as an invoice to save, when it is a valid, unsaved row with a supplier. */
export function invoiceToSave(
  result: InvoiceResult,
): Array<GmailInvoiceToSave> {
  const { invoiceId, partId, selectedSupplierId: supplierId } = result;
  if (result.error || result.skipped || result.saved) {
    return [];
  }
  if (!invoiceId || !partId || !supplierId) {
    return [];
  }

  return [
    {
      invoiceId,
      messageId: result.messageId,
      partId,
      supplierId,
      invoiceName: result.invoiceName || result.filename || "חשבונית",
      invoiceAmount: result.invoiceAmount || 0,
      invoiceDate: result.invoiceDate || null,
      invoiceMonth:
        result.invoiceMonth || new Date().toISOString().substring(0, 7),
      fileName: result.filename || null,
      aiExtracted: result.aiExtracted || false,
      notes: `מקור: ${result.from || ""} | נושא: ${result.subject || ""}`,
    },
  ];
}
