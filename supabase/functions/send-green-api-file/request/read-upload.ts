// The multipart body of a file send: its text fields and the file, buffered.

/** The text fields of a file send, as the caller sent them. */
export type UploadFields = {
  clientId: string | null;
  leadId: string | null;
  groupId: string | null;
  phoneNumber: string | null;
  tenantId: string | null;
  caption: string;
  fileType: string;
  /** Optional sender line chosen by the caller (report/dashboard picker). */
  integrationId: string | null;
  sendKind: FormDataEntryValue | null;
  sendRef: FormDataEntryValue | null;
};

/** The file, fully in memory, with a name and type it always has. */
export type BufferedFile = {
  bytes: Uint8Array<ArrayBuffer>;
  name: string;
  type: string;
};

/** The fields of the form. */
export function uploadFields(form: FormData): UploadFields {
  return {
    clientId: form.get("clientId") as string | null,
    leadId: form.get("leadId") as string | null,
    groupId: form.get("groupId") as string | null,
    phoneNumber: form.get("phoneNumber") as string | null,
    tenantId: form.get("tenantId") as string | null,
    caption: (form.get("caption") as string) || "",
    fileType: (form.get("fileType") as string) || "document",
    integrationId: form.get("integrationId") as string | null,
    sendKind: form.get("sendKind"),
    sendRef: form.get("sendRef"),
  };
}

/**
 * The form's file buffered fully into memory, or null when there is none.
 * Streaming a File from incoming FormData directly into an outgoing FormData
 * can leave the re-encoded body empty, and Green API then answers "file
 * should not be empty".
 */
export async function bufferedFile(
  form: FormData,
): Promise<BufferedFile | null> {
  const raw = form.get("file") as File | null;
  if (!raw) {
    return null;
  }
  const bytes = new Uint8Array(await raw.arrayBuffer());
  const name = raw.name && raw.name.length > 0 ? raw.name : "file";
  const type =
    raw.type && raw.type.length > 0 ? raw.type : "application/octet-stream";
  console.log("[send-green-api-file] received file", {
    name,
    type,
    size: bytes.byteLength,
  });
  return { bytes, name, type };
}
