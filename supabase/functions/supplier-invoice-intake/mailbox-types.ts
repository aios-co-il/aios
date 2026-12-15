import type { ExtractInvoice } from "./extract.ts";
import type { GmailMessage } from "./gmail-messages.ts";
import type { NewSupplier, Supplier } from "./suppliers.ts";

/** The part id of a row whose invoice is the message body itself. */
export const BODY_PART_ID = "body";

/** A supplier_invoices row the import writes. */
export type ImportedInvoiceRow = {
  supplier_id: string;
  invoice_name: string;
  invoice_amount: number;
  invoice_date: string | null;
  invoice_month: string;
  invoice_number: string | null;
  vat_amount: number | null;
  currency: string | null;
  file_path: string | null;
  file_name: string | null;
  ai_extracted: boolean;
  needs_review: boolean;
  notes: string;
  gmail_message_id: string;
  gmail_part_id: string;
};

/** The tenant's invoices, suppliers and files, all scoped to one tenant by the caller. */
export type InvoiceStore = {
  /** Message ids among these that already have a row. */
  importedMessageIds(messageIds: Array<string>): Promise<Set<string>>;
  suppliers(): Promise<Array<Supplier>>;
  createSupplier(supplier: NewSupplier): Promise<Supplier>;
  /** Stores the file and returns its path in the bucket. */
  uploadFile(
    bytes: Uint8Array,
    contentType: string,
    extension: string,
  ): Promise<string>;
  removeFile(path: string): Promise<void>;
  /** Writes the row; false when the message part already has one. */
  insertInvoice(row: ImportedInvoiceRow): Promise<boolean>;
};

/** What one mailbox's run needs: its Gmail reads, the model and the store. */
export type MailboxDeps = {
  listMessageIds(): Promise<Array<string>>;
  getMessage(messageId: string): Promise<GmailMessage>;
  downloadAttachment(
    messageId: string,
    attachmentId: string,
  ): Promise<Uint8Array>;
  extract: ExtractInvoice;
  store: InvoiceStore;
  tenantId: string;
};

/** How a mailbox's run went. */
export type MailboxResult = {
  messagesRead: number;
  invoicesSaved: number;
  needsReview: number;
  errors: Array<string>;
};

/** The parts of one message every row of it shares. */
export type MessageContext = {
  message: GmailMessage;
  subject: string;
  from: string;
  emailDate: string | null;
};
