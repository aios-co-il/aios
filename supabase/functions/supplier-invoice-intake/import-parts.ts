import type { InvoiceAttachment } from "../_shared/gmail-invoices/gmail-attachments.ts";
import {
  isOfKind,
  storedKind,
} from "../_shared/gmail-invoices/stored-kinds.ts";
import type { ExtractedInvoice } from "./extract.ts";
import { messageLinks, messageText } from "./message-text.ts";
import { invoiceRow, saveRow } from "./invoice-row.ts";
import {
  BODY_PART_ID,
  type ImportedInvoiceRow,
  type MailboxDeps,
  type MessageContext,
} from "./mailbox-types.ts";
import type { Supplier } from "./suppliers.ts";

const MAX_NOTE_LINKS = 5;

/**
 * Stores one attachment and writes its row. A file the model calls no
 * invoice is skipped. A file that cannot be stored still gets a row to
 * review, so it is not lost.
 */
export async function importAttachment(
  deps: MailboxDeps,
  suppliers: Array<Supplier>,
  context: MessageContext,
  attachment: InvoiceAttachment,
): Promise<ImportedInvoiceRow | "duplicate" | "skipped"> {
  const messageId = context.message.id;
  let filePath: string | null = null;
  let extracted: ExtractedInvoice | null = null;
  let failure: string | null = null;
  try {
    const bytes = await deps.downloadAttachment(
      messageId,
      attachment.attachmentId,
    );
    const kind = storedKind(attachment);
    if (!kind || !isOfKind(bytes, kind)) {
      console.warn(
        "[supplier-invoice-intake] attachment is not the kind it claims:",
        messageId,
      );
      return "skipped";
    }
    extracted = await deps.extract(
      {
        kind: "file",
        bytes,
        contentType: kind.contentType,
        filename: attachment.filename,
      },
      { subject: context.subject, from: context.from, tenantId: deps.tenantId },
    );
    if (extracted?.isInvoice === false) {
      return "skipped";
    }
    filePath = await deps.store.uploadFile(
      bytes,
      kind.contentType,
      kind.extension,
    );
  } catch (error) {
    console.error(
      "[supplier-invoice-intake] attachment not stored:",
      messageId,
      error,
    );
    failure = errorText(error);
  }

  const row = await invoiceRow(deps, suppliers, context, extracted, {
    partId: attachment.partId,
    filePath,
    fileName: attachment.filename,
    note: failure ? `הקובץ לא נשמר (${failure}); יש לצרף אותו ידנית.` : null,
  });

  return (await saveRow(deps.store, row)) ?? "duplicate";
}

/** Writes a row for a message with no invoice file, such as a Stripe receipt, marked for review. */
export async function importBody(
  deps: MailboxDeps,
  suppliers: Array<Supplier>,
  context: MessageContext,
): Promise<ImportedInvoiceRow | null> {
  const text = messageText(context.message);
  const extracted = text
    ? await deps.extract(
        { kind: "text", text },
        {
          subject: context.subject,
          from: context.from,
          tenantId: deps.tenantId,
        },
      )
    : null;
  const links = messageLinks(text, MAX_NOTE_LINKS);
  const note = [
    "אין קובץ מצורף: החשבונית היא גוף המייל או קישור. יש להוריד את הקובץ ולצרף אותו.",
    ...links,
  ].join("\n");

  const row = await invoiceRow(deps, suppliers, context, extracted, {
    partId: BODY_PART_ID,
    filePath: null,
    fileName: null,
    note,
  });

  return saveRow(deps.store, row);
}

/** The error's message, short enough for a status column. */
export function errorText(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 200);
}
