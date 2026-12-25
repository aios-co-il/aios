/**
 * Files a request carries to a Claude project (aios#1624): pictures from the app chat, Carmen's
 * chat in the system and WhatsApp. Each is copied into the private `carmen-media` bucket under
 * `project-files/<tenant id>/`, outside any member's org folder, and the project gets a signed
 * link that expires: the project answers later, so the turn's own copy (removed when the turn
 * ends) can't be the one it reads. A file that can't be copied or signed is logged and left out.
 */
import { onPublicApi } from "../public-api/url.ts";
import type { DbClient } from "../supabase-clients.ts";
import { WHATSAPP_PICTURES_BUCKET } from "../carmen/whatsapp-picture/bucket.ts";
import type { InboundPicture } from "../carmen/whatsapp-picture/turn.ts";

/** The private bucket project files are kept in. */
export const PROJECT_FILES_BUCKET = WHATSAPP_PICTURES_BUCKET;
/** The top folder of project files, one folder per org inside it. */
export const PROJECT_FILES_FOLDER = "project-files";
/** How long a project's link to a file works, in seconds. */
export const PROJECT_FILE_LINK_SECONDS = 24 * 60 * 60;

/**
 * A file as the project reads it: the name the user saw and a link that expires; `path` is
 * where it is kept in the bucket, so a shorter link can be signed for it.
 */
export type ProjectFile = { name: string; url: string; path?: string };

/** A file to share: its bytes, type and the name the user saw. */
export type FileToShare = { bytes: Uint8Array; mime: string; name: string };

/** A stored file to share: where it is and the name the user saw. */
export type StoredFile = { bucket: string; path: string; name: string };

/** The storage calls this module makes; each rejects on failure. */
export interface ProjectFileStore {
  download(
    bucket: string,
    path: string,
  ): Promise<{ bytes: Uint8Array; mime: string }>;
  upload(path: string, bytes: Uint8Array, mime: string): Promise<void>;
  sign(path: string, seconds: number): Promise<string>;
}

/** The service client's storage. */
export function projectFileStore(sb: DbClient): ProjectFileStore {
  return {
    async download(bucket, path) {
      const { data, error } = await sb.storage.from(bucket).download(path);
      if (error || !data) {
        throw error ?? new Error("empty download");
      }
      return {
        bytes: new Uint8Array(await data.arrayBuffer()),
        mime: data.type || "application/octet-stream",
      };
    },
    async upload(path, bytes, mime) {
      const { error } = await sb.storage
        .from(PROJECT_FILES_BUCKET)
        .upload(path, bytes, { contentType: mime, upsert: false });
      if (error) {
        throw error;
      }
    },
    async sign(path, seconds) {
      const { data, error } = await sb.storage
        .from(PROJECT_FILES_BUCKET)
        .createSignedUrl(path, seconds);
      if (error || !data?.signedUrl) {
        throw error ?? new Error("no signed url");
      }
      // Links people get use the custom domain (api.aios.co.il), never supabase.co.
      return onPublicApi(data.signedUrl);
    },
  };
}

/** Copies the stored files for the project; the ones that fail are logged and left out. */
export async function shareStoredFiles(
  store: ProjectFileStore,
  tenantId: string,
  files: ReadonlyArray<StoredFile>,
): Promise<Array<ProjectFile>> {
  const shared = await Promise.all(
    files.map(async (file) => {
      try {
        const { bytes, mime } = await store.download(file.bucket, file.path);
        return await shareFile(store, tenantId, {
          bytes,
          mime,
          name: file.name,
        });
      } catch (cause) {
        console.error(
          `[project-routes] file not shared: ${file.bucket}/${file.path}: ${String(cause).slice(0, 200)}`,
        );
        return null;
      }
    }),
  );
  return shared.filter((file): file is ProjectFile => file !== null);
}

/** Stores one file in the org's project folder and signs a link to it for `seconds`. */
export async function shareFile(
  store: ProjectFileStore,
  tenantId: string,
  file: FileToShare,
  seconds = PROJECT_FILE_LINK_SECONDS,
): Promise<ProjectFile> {
  const path = `${PROJECT_FILES_FOLDER}/${tenantId}/${crypto.randomUUID()}${extensionOf(file.mime)}`;
  await store.upload(path, file.bytes, file.mime);
  return {
    name: file.name,
    url: await store.sign(path, seconds),
    path,
  };
}

/** The file ending for a type, or none for one it doesn't know. */
export function extensionOf(mime: string): string {
  const sub = mime.split(";")[0].trim().split("/")[1] ?? "";
  return /^[a-z0-9.+-]{1,20}$/i.test(sub)
    ? `.${sub.replace("jpeg", "jpg").replace(/^x-|\+.*$/g, "")}`
    : "";
}

/** The message's picture shared with the project, or none when it has none or can't be read. */
export async function sharePicture(
  sb: DbClient,
  tenantId: string,
  picture: InboundPicture | null | undefined,
): Promise<Array<ProjectFile>> {
  if (!picture) {
    return [];
  }
  try {
    const read = await picture.read();
    if (!read.ok) {
      console.warn(`[project-routes] picture not read (${read.refusal})`);
      return [];
    }
    const file = {
      bytes: read.bytes,
      mime: read.mime,
      name: "WhatsApp picture",
    };
    return [await shareFile(projectFileStore(sb), tenantId, file)];
  } catch (cause) {
    // The picture's address may be signed: only the error's kind is logged.
    console.error(
      `[project-routes] picture not shared: ${cause instanceof Error ? cause.name : "error"}`,
    );
    return [];
  }
}
