/** Messages, parts and an in-memory store for the import-mailbox tests. */
import type { ExtractedInvoice, InvoiceSource } from "./extract.ts";
import type { GmailMessage, GmailPart } from "./gmail-messages.ts";
import type {
  ImportedInvoiceRow,
  InvoiceStore,
  MailboxDeps,
} from "./mailbox-types.ts";
import type { NewSupplier, Supplier } from "./suppliers.ts";

export const TENANT = "22222222-2222-4222-8222-222222222222";
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7 invoice");
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1,
]);

/** A message from the sender with these parts. */
export function message(
  id: string,
  from: string,
  parts: Array<GmailPart>,
): GmailMessage {
  return {
    id,
    payload: {
      partId: "",
      mimeType: "multipart/mixed",
      headers: [
        { name: "From", value: from },
        { name: "Subject", value: `Invoice ${id}` },
        { name: "Date", value: "Tue, 01 Dec 2026 09:00:00 +0200" },
      ],
      parts,
    },
  };
}

/** A PDF attachment part. */
export function pdfPart(partId: string): GmailPart {
  return {
    partId,
    mimeType: "application/pdf",
    filename: `invoice-${partId}.pdf`,
    body: { attachmentId: `att-${partId}` },
  };
}

/** A logo picture, as signatures attach them. */
export const logoPart: GmailPart = {
  partId: "9",
  mimeType: "image/png",
  filename: "logo.png",
  body: { attachmentId: "att-logo" },
};

/** A plain-text body part (ASCII text only). */
export function textPart(text: string): GmailPart {
  return {
    partId: "0",
    mimeType: "text/plain",
    filename: "",
    body: { data: btoa(text).replace(/\+/g, "-").replace(/\//g, "_") },
  };
}

/** A full extraction of a Vercel invoice. */
export const EXTRACTED: ExtractedInvoice = {
  isInvoice: true,
  supplierName: "Vercel Inc",
  supplierCategory: "software",
  invoiceName: "Vercel Pro - November",
  invoiceNumber: "INV-1",
  totalAmount: 20,
  vatAmount: 0,
  currency: "USD",
  invoiceDate: "2026-11-30",
};

/** A store in memory that records what the run wrote. */
export function memoryStore(existingMessageIds: Array<string> = []) {
  const rows: Array<ImportedInvoiceRow> = [];
  const created: Array<NewSupplier> = [];
  const removed: Array<string> = [];
  const suppliers: Array<Supplier> = [
    { id: "s-vercel", name: "Vercel", email: null },
  ];
  const store: InvoiceStore = {
    importedMessageIds: async (ids) =>
      new Set(ids.filter((id) => existingMessageIds.includes(id))),
    suppliers: async () => [...suppliers],
    createSupplier: async (supplier) => {
      created.push(supplier);
      return {
        id: `s-new-${created.length}`,
        name: supplier.name,
        email: supplier.email,
      };
    },
    uploadFile: async (_bytes, _type, extension) =>
      `${TENANT}/gmail-invoices/f${rows.length}.${extension}`,
    removeFile: async (path) => {
      removed.push(path);
    },
    insertInvoice: async (row) => {
      if (
        rows.some(
          (r) =>
            r.gmail_message_id === row.gmail_message_id &&
            r.gmail_part_id === row.gmail_part_id,
        )
      ) {
        return false;
      }
      rows.push(row);
      return true;
    },
  };

  return { store, rows, created, removed };
}

/** Deps around the messages, with an extractor that answers per source kind. */
export function deps(
  messages: Array<GmailMessage>,
  store: InvoiceStore,
  extract: (source: InvoiceSource) => ExtractedInvoice | null = () => EXTRACTED,
): MailboxDeps {
  const byId = new Map(messages.map((m) => [m.id, m]));
  return {
    tenantId: TENANT,
    listMessageIds: async () => messages.map((m) => m.id),
    getMessage: async (id: string) => {
      const found = byId.get(id);
      if (!found) {
        throw new Error(`no message ${id}`);
      }
      return found;
    },
    downloadAttachment: async (_id: string, attachmentId: string) =>
      attachmentId === "att-logo" ? PNG_BYTES : PDF_BYTES,
    extract: async (source: InvoiceSource) => extract(source),
    store,
  };
}
