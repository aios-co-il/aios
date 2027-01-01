/**
 * Where a file a coding agent uploads for a send is kept: the private `carmen-media` bucket, under
 * `agent-uploads/<tenant id>/<upload id>/<name>`. The bucket's policies let a member reach only a
 * top folder named by their org's id, so only the service client reads this one.
 */
import { WHATSAPP_PICTURES_BUCKET } from "../carmen/whatsapp-picture/bucket.ts";
import { asUuidOrNull } from "../uuid.ts";

export const AGENT_UPLOADS_BUCKET = WHATSAPP_PICTURES_BUCKET;

const FOLDER = "agent-uploads";

/** The ending decides how WhatsApp shows the file, so only these are taken. */
const FILE_NAME = /^[\w.-]{1,80}\.(png|jpe?g|webp|gif|mp4|pdf)$/i;

const MEDIA_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  pdf: "application/pdf",
};

/** The media type a file name's ending says, or null for one uploads don't take. */
export function mediaTypeOf(fileName: string): string | null {
  const ending = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
  return MEDIA_TYPES[ending] ?? null;
}

/** This bucket's address in front of a path: plain (uploadAddress) or signed. */
const ADDRESS = new RegExp(
  `^https://[^/]+/storage/v1/object/(sign/)?${AGENT_UPLOADS_BUCKET}/`,
);

/** The name a file is stored under, or null for a type that isn't taken. */
export function safeFileName(fileName: string): string | null {
  const dot = fileName.lastIndexOf(".");
  const stem = fileName
    .slice(0, Math.max(dot, 0))
    .replace(/[^\w-]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, 60)
    .replace(/_+$/, "");
  const name = `${stem || "file"}${dot < 0 ? "" : fileName.slice(dot).trim()}`;
  return FILE_NAME.test(name) ? name : null;
}

/** A new path in the org's folder for a file of this name, or null for a type that isn't taken. */
export function newUploadPath(
  tenantId: string,
  fileName: string,
): string | null {
  const name = safeFileName(fileName);
  return name ? `${FOLDER}/${tenantId}/${crypto.randomUUID()}/${name}` : null;
}

/** The upload of this org that a path, or this bucket's address of it, names; else null. */
export function uploadPathOf(value: unknown, tenantId: string): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const path = value
    .trim()
    .replace(ADDRESS, "")
    .replace(/[?#].*$/, "");
  const [folder, tenant, id, name, ...rest] = path.split("/");
  const own = folder === FOLDER && tenant === tenantId && !!asUuidOrNull(id);
  return own && FILE_NAME.test(name ?? "") && rest.length === 0 ? path : null;
}

/**
 * The upload's plain address, which opens nothing without a signature. A queued send keeps this
 * one: it stays the same when the send is repeated, so the duplicate check knows it.
 */
export function uploadAddress(supabaseUrl: string, path: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/${AGENT_UPLOADS_BUCKET}/${path}`;
}
