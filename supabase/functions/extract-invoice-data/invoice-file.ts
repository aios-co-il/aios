import type { DbClient } from "../_shared/supabase-clients.ts";
import { callerMayReadInvoice } from "./caller.ts";

/**
 * The uploaded invoice's row and its file as a data URL for OpenAI. Another
 * tenant's invoice reads as not found, so its existence is not revealed.
 */
export async function readInvoiceFile(
  admin: DbClient,
  invoiceId: string,
  userId: string,
) {
  const { data: row, error: rowErr } = await admin
    .from("invoice_uploads")
    .select("id, file_path, mime_type, tenant_id")
    .eq("id", invoiceId)
    .single();
  if (
    rowErr ||
    !row ||
    !(await callerMayReadInvoice(admin, row.tenant_id, userId))
  ) {
    throw new Error("invoice not found");
  }

  const { data: file, error: dlErr } = await admin.storage
    .from("invoices")
    .download(row.file_path);
  if (dlErr || !file) {
    throw new Error("download failed: " + dlErr?.message);
  }

  const b64 = toBase64(new Uint8Array(await file.arrayBuffer()));
  const mime = row.mime_type || file.type || "image/jpeg";
  return { row, dataUrl: `data:${mime};base64,${b64}` };
}

/** Base64 of the bytes, built one character per byte as before the split. */
function toBase64(buf: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < buf.length; i++) {
    binary += String.fromCharCode(buf[i]);
  }
  return btoa(binary);
}
