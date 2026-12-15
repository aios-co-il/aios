// The JSON body of a service-role file send: who sends, from which line of
// which tenant, to whom, and the file's https URL.
import type { UploadFields } from "./read-upload.ts";

/** A file Green API fetches by URL. */
export type UrlFile = { url: string; name: string; type: string };

export type UrlSend = {
  fields: UploadFields & { tenantId: string; integrationId: string };
  senderUserId: string;
  file: UrlFile;
};

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
};

/** The body, or what is missing from it. */
export async function readUrlSend(
  req: Request,
): Promise<UrlSend | { error: string }> {
  const raw: unknown = await req.json().catch(() => null);
  function field(key: string): string | null {
    const value =
      raw && typeof raw === "object" ? Reflect.get(raw, key) : undefined;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  }
  const tenantId = field("tenantId");
  const integrationId = field("integrationId");
  const senderUserId = field("senderUserId");
  if (!tenantId || !integrationId || !senderUserId) {
    return { error: "tenantId, integrationId and senderUserId are required" };
  }
  const url = httpsUrl(field("fileUrl"));
  if (!url) {
    return { error: "fileUrl must be an https URL" };
  }
  const name =
    readableName(field("filename") || url.pathname.split("/").pop() || "") ||
    "file";
  return {
    senderUserId,
    fields: {
      tenantId,
      integrationId,
      clientId: field("clientId"),
      leadId: field("leadId"),
      groupId: field("groupId"),
      phoneNumber: field("phoneNumber"),
      caption: field("caption") ?? "",
      fileType: "document",
      sendKind: field("sendKind"),
      sendRef: field("sendRef"),
    },
    file: { url: url.href, name, type: mimeOf(name) },
  };
}

/** The URL when it parses and is https, else null. */
function httpsUrl(value: string | null): URL | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** A percent-encoded file name decoded; a malformed one stays as sent. */
function readableName(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** The MIME type the chat row shows, from the file name's extension. */
function mimeOf(name: string): string {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? "application/octet-stream";
}
