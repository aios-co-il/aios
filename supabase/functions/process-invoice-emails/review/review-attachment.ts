import {
  type InvoiceAttachment,
  toStandardBase64,
} from "../../_shared/gmail-invoices/gmail-attachments.ts";
import { extractWithAi } from "./extract-with-ai.ts";
import { invoiceDateAndMonth } from "./invoice-date.ts";
import { supplierByName } from "./match-supplier.ts";
import type { MessageInfo, ReviewRow, Supplier } from "./types.ts";

type AttachmentContext = {
  accessToken: string;
  suppliers: Array<Supplier>;
  openAiKey: string | undefined;
  /** The supplier matched so far for this message. */
  matchedSupplier: Supplier | null;
};

/** The suggested row for one attachment, and the supplier matched after reading it. */
export async function reviewAttachment(
  info: MessageInfo,
  att: InvoiceAttachment,
  context: AttachmentContext,
): Promise<{ row: ReviewRow; matchedSupplier: Supplier | null }> {
  const { messageId, subject, from, fromEmail } = info;
  let { matchedSupplier } = context;
  const data = await downloadAttachmentData(
    messageId,
    att,
    context.accessToken,
  );
  if (data === null) {
    const row = {
      messageId,
      subject,
      from,
      filename: att.filename,
      error: "Failed to download attachment",
    };
    return { row, matchedSupplier };
  }

  // The file is stored only when the user saves the row (the store action).
  const base64Data = toStandardBase64(data);
  let invoiceName = subject || att.filename;
  let invoiceAmount = 0;
  let aiExtracted = false;

  const extracted = await extractWithAi(
    att.mimeType,
    base64Data,
    context.openAiKey,
  );
  if (extracted) {
    if (extracted.invoice_name) {
      invoiceName = extracted.invoice_name;
    }
    if (extracted.invoice_amount) {
      invoiceAmount = extracted.invoice_amount;
    }
    aiExtracted = true;
    if (!matchedSupplier && extracted.supplier_name) {
      matchedSupplier = supplierByName(
        context.suppliers,
        extracted.supplier_name,
      );
    }
  }

  const { invoiceDate, invoiceMonth } = invoiceDateAndMonth(info.date);
  const row = {
    messageId,
    subject,
    from,
    fromEmail,
    filename: att.filename,
    partId: att.partId,
    invoiceName,
    invoiceAmount,
    invoiceDate,
    invoiceMonth,
    aiExtracted,
    matchedSupplierId: matchedSupplier?.id || null,
    matchedSupplierName: matchedSupplier?.name || null,
  };
  return { row, matchedSupplier };
}

/** The attachment's base64url data from Gmail, or null when it cannot be downloaded. */
async function downloadAttachmentData(
  messageId: string,
  att: InvoiceAttachment,
  accessToken: string,
): Promise<string | null> {
  const attRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${att.attachmentId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  const attData = await attRes.json();
  if (!attRes.ok || !attData.data) {
    return null;
  }
  return attData.data;
}
