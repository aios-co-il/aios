import {
  downloadAttachment,
  findInvoiceAttachment,
} from "../_shared/gmail-invoices/gmail-attachments.ts";
import {
  isOfKind,
  storedKind,
} from "../_shared/gmail-invoices/stored-kinds.ts";

/** The part of a storage bucket this needs: called as the user, so storage rules decide who may upload where. */
export type InvoiceBucket = {
  upload(
    path: string,
    body: Uint8Array,
    options: { contentType: string },
  ): Promise<{ error: { message: string } | null }>;
};

/** An attachment the user chose to keep. */
export type FileToStore = { messageId: string; partId: string };

/** Where the attachment was stored, or why it was not. */
export type StoredFile = FileToStore &
  ({ filePath: string } | { error: string });

/**
 * Copies the chosen attachments from Gmail into the tenant's invoice folder.
 * Runs only when the user saves, so an attachment they looked at and did not
 * keep is never stored. One failed file does not stop the others.
 */
export async function storeInvoiceFiles(
  bucket: InvoiceBucket,
  accessToken: string,
  tenantId: string,
  files: Array<FileToStore>,
): Promise<Array<StoredFile>> {
  const stored: Array<StoredFile> = [];
  for (const file of files) {
    try {
      const filePath = await storeInvoiceFile(
        bucket,
        accessToken,
        tenantId,
        file,
      );
      stored.push({ ...file, filePath });
    } catch (error) {
      console.error("Invoice file was not stored:", error);
      stored.push({ ...file, error: "The file could not be stored" });
    }
  }

  return stored;
}

async function storeInvoiceFile(
  bucket: InvoiceBucket,
  accessToken: string,
  tenantId: string,
  file: FileToStore,
): Promise<string> {
  const attachment = await findInvoiceAttachment(
    accessToken,
    file.messageId,
    file.partId,
  );
  if (!attachment) {
    throw new Error("The message no longer has this attachment");
  }
  const bytes = await downloadAttachment(
    accessToken,
    file.messageId,
    attachment.attachmentId,
  );
  const kind = storedKind(attachment);
  if (!kind) {
    throw new Error("The attachment is not a PDF or a supported picture");
  }
  if (!isOfKind(bytes, kind)) {
    throw new Error("The attachment's content is not the kind it claims");
  }
  const filePath = `${tenantId}/gmail-invoices/${crypto.randomUUID()}.${kind.extension}`;
  const { error } = await bucket.upload(filePath, bytes, {
    contentType: kind.contentType,
  });
  if (error) {
    throw new Error(`Invoice file upload failed: ${error.message}`);
  }

  return filePath;
}
