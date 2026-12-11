/** One reviewed attachment as `process-invoice-emails` returns it, plus the row's UI state. */
export interface InvoiceResult {
  messageId: string;
  subject?: string;
  from?: string;
  fromEmail?: string;
  filename?: string;
  partId?: string;
  invoiceName?: string;
  invoiceAmount?: number;
  invoiceDate?: string | null;
  invoiceMonth?: string;
  aiExtracted?: boolean;
  matchedSupplierId?: string | null;
  matchedSupplierName?: string | null;
  error?: string;
  skipped?: boolean;
  // UI state
  /** The id the saved invoice gets: one per reviewed row, the same on each try. */
  invoiceId?: string;
  selectedSupplierId?: string;
  saved?: boolean;
}

/** A supplier a reviewed row can be assigned to. */
export type InvoiceSupplier = { id: string; name: string };

/** Changes one reviewed row by its index in the full results list. */
export type UpdateResult = (
  index: number,
  updates: Partial<InvoiceResult>,
) => void;

/** True for a row that found an attachment and read it without error. */
export function isValidResult(result: InvoiceResult) {
  return !result.error && !result.skipped;
}

/** True for a valid row that still waits to be saved and has a supplier. */
export function isReadyToSave(result: InvoiceResult) {
  return !result.saved && !!result.selectedSupplierId;
}
