import {
  type InvoiceAttachment,
  invoiceAttachments,
} from "../../_shared/gmail-invoices/gmail-attachments.ts";
import { reviewAttachment } from "./review-attachment.ts";
import { emailHeader, senderEmail } from "./email-headers.ts";
import { supplierByEmail } from "./match-supplier.ts";
import type { MessageInfo, ReviewRow, Supplier } from "./types.ts";

/** The rows for one message: one per invoice attachment, a skip, or an error. */
export async function reviewMessage(
  messageId: string,
  accessToken: string,
  suppliers: Array<Supplier>,
  openAiKey: string | undefined,
): Promise<Array<ReviewRow>> {
  const msgRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  const msgData = await msgRes.json();
  if (!msgRes.ok) {
    return [
      {
        messageId,
        error: msgData.error?.message || "Failed to fetch message",
      },
    ];
  }

  const info = messageInfo(messageId, msgData.payload);
  const attachments = invoiceAttachments(msgData.payload);
  if (attachments.length === 0) {
    const { subject, from } = info;
    return [
      { messageId, subject, from, error: "no_attachments", skipped: true },
    ];
  }

  return await reviewAttachments(
    info,
    attachments,
    accessToken,
    suppliers,
    openAiKey,
  );
}

/** Sender, subject and date of a Gmail payload. */
function messageInfo(messageId: string, payload: unknown): MessageInfo {
  const from = emailHeader(payload, "From");
  return {
    messageId,
    subject: emailHeader(payload, "Subject"),
    from,
    fromEmail: senderEmail(from),
    date: emailHeader(payload, "Date"),
  };
}

/**
 * Reviews each attachment in order. A supplier matched by name for one
 * attachment carries over to the message's later attachments.
 */
async function reviewAttachments(
  info: MessageInfo,
  attachments: Array<InvoiceAttachment>,
  accessToken: string,
  suppliers: Array<Supplier>,
  openAiKey: string | undefined,
): Promise<Array<ReviewRow>> {
  const rows: Array<ReviewRow> = [];
  let matchedSupplier = supplierByEmail(suppliers, info.fromEmail);

  for (const att of attachments) {
    try {
      const reviewed = await reviewAttachment(info, att, {
        accessToken,
        suppliers,
        openAiKey,
        matchedSupplier,
      });
      matchedSupplier = reviewed.matchedSupplier;
      rows.push(reviewed.row);
    } catch (attErr) {
      console.error("Attachment processing error:", attErr);
      const { messageId, subject, from } = info;
      rows.push({
        messageId,
        subject,
        from,
        filename: att.filename,
        error: String(attErr),
      });
    }
  }

  return rows;
}
