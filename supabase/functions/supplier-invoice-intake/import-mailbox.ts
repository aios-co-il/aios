import { invoiceAttachments } from "../_shared/gmail-invoices/gmail-attachments.ts";
import type { InvoiceAttachment } from "../_shared/gmail-invoices/gmail-attachments.ts";
import { storedKind } from "../_shared/gmail-invoices/stored-kinds.ts";
import { type GmailMessage, messageHeader } from "./gmail-messages.ts";
import { errorText, importAttachment, importBody } from "./import-parts.ts";
import type {
  ImportedInvoiceRow,
  MailboxDeps,
  MailboxResult,
  MessageContext,
} from "./mailbox-types.ts";
import type { Supplier } from "./suppliers.ts";

/** Messages one mailbox imports per run; the rest wait for the next day's run. */
export const MAX_MESSAGES_PER_RUN = 15;

/**
 * Imports the label's messages that have no row yet, newest first, up to
 * MAX_MESSAGES_PER_RUN. Each message ends with at least one row, so it is not
 * read again; a message that fails before any row is retried the next day.
 */
export async function importMailbox(deps: MailboxDeps): Promise<MailboxResult> {
  const result: MailboxResult = {
    messagesRead: 0,
    invoicesSaved: 0,
    needsReview: 0,
    errors: [],
  };
  const messageIds = await deps.listMessageIds();
  const imported = await deps.store.importedMessageIds(messageIds);
  const fresh = messageIds
    .filter((id) => !imported.has(id))
    .slice(0, MAX_MESSAGES_PER_RUN);
  const suppliers = await deps.store.suppliers();

  for (const messageId of fresh) {
    try {
      const rows = await importMessage(deps, suppliers, messageId);
      result.messagesRead += 1;
      result.invoicesSaved += rows.length;
      result.needsReview += rows.filter((row) => row.needs_review).length;
    } catch (error) {
      console.error(
        "[supplier-invoice-intake] message failed:",
        messageId,
        error,
      );
      result.errors.push(`${messageId}: ${errorText(error)}`);
    }
  }

  return result;
}

/** Writes the rows of one message: one per invoice file, else one for its body. */
async function importMessage(
  deps: MailboxDeps,
  suppliers: Array<Supplier>,
  messageId: string,
): Promise<Array<ImportedInvoiceRow>> {
  const message = await deps.getMessage(messageId);
  const context: MessageContext = {
    message,
    subject: messageHeader(message, "Subject"),
    from: messageHeader(message, "From"),
    emailDate: isoDate(messageHeader(message, "Date")),
  };
  const saved: Array<ImportedInvoiceRow> = [];
  let filesHandled = 0;

  for (const attachment of invoiceFiles(message)) {
    const outcome = await importAttachment(
      deps,
      suppliers,
      context,
      attachment,
    );
    if (outcome !== "skipped") {
      filesHandled += 1;
    }
    if (typeof outcome === "object") {
      saved.push(outcome);
    }
  }
  // The body stands in only when no file of the message is an invoice.
  if (filesHandled > 0) {
    return saved;
  }

  const bodyRow = await importBody(deps, suppliers, context);

  return bodyRow ? [bodyRow] : [];
}

/** The message's PDFs, or its pictures when it has no PDF (pictures are often logos). */
function invoiceFiles(message: GmailMessage): Array<InvoiceAttachment> {
  const attachments = invoiceAttachments(message.payload);
  const pdfs = attachments.filter(
    (attachment) => storedKind(attachment)?.extension === "pdf",
  );

  return pdfs.length > 0 ? pdfs : attachments;
}

/** The header's date as YYYY-MM-DD, or null when it does not parse. */
function isoDate(header: string): string | null {
  const date = new Date(header);

  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
