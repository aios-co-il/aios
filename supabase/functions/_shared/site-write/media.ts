/**
 * Files for site pages, in the public `site-media` bucket (docs/site-cms-plan.md §3.3). Content
 * names a file as `media:<path>`; the site app turns that into the bucket's address.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { Editor } from "./editor.ts";
import { SiteWriteError } from "./editor.ts";

export const SITE_MEDIA_BUCKET = "site-media";

/** 15 MB, the bucket's limit and the landing-page video limit. */
export const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

const TYPES: Record<string, { kind: "image" | "video"; extension: string }> = {
  "image/jpeg": { kind: "image", extension: "jpg" },
  "image/png": { kind: "image", extension: "png" },
  "image/webp": { kind: "image", extension: "webp" },
  "image/avif": { kind: "image", extension: "avif" },
  "image/gif": { kind: "image", extension: "gif" },
  "video/mp4": { kind: "video", extension: "mp4" },
};

/** Stores an uploaded file and records it; returns the `media:` name content uses. */
export async function uploadMedia(
  db: DbClient,
  editor: Editor,
  siteId: string,
  file: { bytes: Uint8Array; type: string; alt: string },
): Promise<{ file: string; kind: "image" | "video" }> {
  const type = TYPES[file.type];
  if (!type) {
    throw new SiteWriteError(
      "invalid",
      `file type ${file.type} is not allowed`,
    );
  }
  if (file.bytes.length === 0 || file.bytes.length > MAX_MEDIA_BYTES) {
    throw new SiteWriteError(
      "invalid",
      "file must be between 1 byte and 15 MB",
    );
  }
  if (!matchesType(file.bytes, file.type)) {
    throw new SiteWriteError("invalid", "file content does not match its type");
  }

  const path = `${siteId}/${crypto.randomUUID()}.${type.extension}`;
  const { error: uploadError } = await db.storage
    .from(SITE_MEDIA_BUCKET)
    .upload(path, file.bytes, { contentType: file.type, upsert: false });
  if (uploadError) {
    throw new Error(`media upload failed: ${uploadError.message}`);
  }

  const { error } = await db.from("site_media").insert({
    tenant_id: editor.tenantId,
    site_id: siteId,
    path,
    kind: type.kind,
    alt: file.alt.slice(0, 300),
    uploaded_by: editor.userId,
  });
  if (error) {
    // Roll back the stored file, so no unrecorded file stays public.
    const { error: removeError } = await db.storage
      .from(SITE_MEDIA_BUCKET)
      .remove([path]);
    if (removeError) {
      console.error(
        "site media: orphan file left after failed insert",
        path,
        removeError,
      );
    }
    throw new Error(`media record failed: ${error.message}`);
  }

  return { file: `media:${path}`, kind: type.kind };
}

/** The site's files, newest first. */
export async function listMedia(db: DbClient, editor: Editor, siteId: string) {
  const { data, error } = await db
    .from("site_media")
    .select("id,path,kind,alt,width,height,created_at")
    .eq("tenant_id", editor.tenantId)
    .eq("site_id", siteId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    throw new Error(`media lookup failed: ${error.message}`);
  }
  return data.map((row) => ({ ...row, file: `media:${row.path}` }));
}

/** Whether the file's first bytes are those of its declared type. */
export function matchesType(bytes: Uint8Array, type: string): boolean {
  switch (type) {
    case "image/jpeg":
      return head(bytes, 3).join() === "255,216,255";
    case "image/png":
      return head(bytes, 8).join() === "137,80,78,71,13,10,26,10";
    case "image/gif":
      return ascii(bytes, 4) === "GIF8";
    case "image/webp":
      return ascii(bytes, 4) === "RIFF" && ascii(bytes, 4, 8) === "WEBP";
    case "image/avif":
      return (
        ascii(bytes, 4, 4) === "ftyp" && ascii(bytes, 4, 8).startsWith("avi")
      );
    case "video/mp4":
      return ascii(bytes, 4, 4) === "ftyp";
    default:
      return false;
  }
}

/** `length` bytes from `offset`. */
function head(bytes: Uint8Array, length: number, offset = 0): Array<number> {
  return Array.from(bytes.slice(offset, offset + length));
}

/** `length` bytes from `offset`, read as ASCII. */
function ascii(bytes: Uint8Array, length: number, offset = 0): string {
  return String.fromCharCode(...head(bytes, length, offset));
}
