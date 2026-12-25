/**
 * The files a member's own Claude works with: pictures sent to it on WhatsApp and files it made to
 * send. They sit in the private `carmen-media` bucket under `project-files/<org>/claude/<member>/`,
 * and Claude names one by a reference ("aios-file:<id>.png#name.png"). A reference is read only
 * inside the caller's own folder, so it never opens another member's or org's file.
 */
import { onPublicApi } from "../public-api/url.ts";
import type { InboundPicture } from "../carmen/whatsapp-picture/turn.ts";
import {
  extensionOf,
  PROJECT_FILES_BUCKET,
  PROJECT_FILES_FOLDER,
  type ProjectFileStore,
} from "../project-routes/files.ts";
import { MAX_REPLY_FILES } from "../project-routes/reply-files.ts";
import type { DbClient } from "../supabase-clients.ts";

/** The member whose Claude it is: always from the sign-in or the route, never from a request. */
export type FileOwner = { tenantId: string; userId: string };

const REF =
  /^aios-file:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\.[a-z0-9]{1,8})?)(?:#(\S*))?$/;
/** Longer than a queued send waits for its approval (24 hours). */
const OWN_FILE_LINK_SECONDS = 48 * 60 * 60;

/** Where the file a reference names is kept, or null when it is not a reference. */
export function ownFilePath(owner: FileOwner, ref: string): string | null {
  const file = REF.exec(ref)?.[1];
  return file ? `${folderOf(owner)}${file}` : null;
}

/** Keeps a picture the member sent on WhatsApp for their Claude; null when it can't be read. */
export async function keepInboundPicture(
  store: Pick<ProjectFileStore, "upload">,
  owner: FileOwner,
  picture: InboundPicture,
): Promise<string | null> {
  try {
    const read = await picture.read();
    if (!read.ok) {
      console.warn(`[claude-byo] picture not read (${read.refusal})`);
      return null;
    }
    const file = `${crypto.randomUUID()}${extensionOf(read.mime)}`;
    await store.upload(`${folderOf(owner)}${file}`, read.bytes, read.mime);
    return `aios-file:${file}`;
  } catch (cause) {
    // The picture's address may be signed: only the error's kind is logged.
    console.error(
      `[claude-byo] picture not kept: ${cause instanceof Error ? cause.name : "error"}`,
    );
    return null;
  }
}

/** A link to upload one file into the member's folder, and the reference that names it after. */
export async function createOwnUpload(
  sb: Pick<DbClient, "storage">,
  owner: FileOwner,
  name: string,
): Promise<{ file: string; upload_url: string }> {
  const ending = /\.[a-z0-9]{1,8}$/i.exec(name.trim())?.[0].toLowerCase() ?? "";
  const file = `${crypto.randomUUID()}${ending}`;
  const { data, error } = await sb.storage
    .from(PROJECT_FILES_BUCKET)
    .createSignedUploadUrl(`${folderOf(owner)}${file}`);
  if (error || !data?.signedUrl) {
    throw new Error(`upload link failed: ${error?.message ?? "no URL"}`);
  }
  return {
    file: `aios-file:${file}#${encodeURIComponent(name.trim())}`,
    upload_url: onPublicApi(data.signedUrl),
  };
}

/**
 * The tool's arguments with every reference in `files` turned into a link that expires, so the
 * send tools and the person who approves a queued send see plain links. Throws on a reference
 * that names no file of the member's. A list too long to send is left for the tool to refuse.
 */
export async function withFileLinks(
  store: () => Pick<ProjectFileStore, "sign">,
  owner: FileOwner,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const files = args.files;
  if (
    !Array.isArray(files) ||
    files.length > MAX_REPLY_FILES ||
    !files.some(isReference)
  ) {
    return args;
  }
  const links = files.map(async (file: unknown) => {
    if (!isReference(file)) {
      return file;
    }
    const path = ownFilePath(owner, file);
    if (!path) {
      throw new Error(`not a file reference: ${file.slice(0, 80)}`);
    }
    const link = await store()
      .sign(path, OWN_FILE_LINK_SECONDS)
      .catch((cause) => {
        console.error("[claude-byo] own file not signed:", cause);
        throw new Error("file not found: upload it before you send it");
      });
    const name = REF.exec(file)?.[2];
    return name ? `${link}#${name}` : link;
  });
  return { ...args, files: await Promise.all(links) };
}

/** Whether a value is meant as a reference, valid or not. */
function isReference(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("aios-file:");
}

/** The member's folder; no storage policy lets a signed-in member list it. */
function folderOf({ tenantId, userId }: FileOwner): string {
  return `${PROJECT_FILES_FOLDER}/${tenantId}/claude/${userId}/`;
}
