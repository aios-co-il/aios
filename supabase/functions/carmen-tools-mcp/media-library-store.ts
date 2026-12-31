/** Storage and rows of the gateway's media library: `media/<gateway user>/<id>/<name>`. */
import { safeFileName } from "../_shared/agent-uploads/path.ts";
import { uploadLink } from "../_shared/agent-uploads/store.ts";
import { onPublicApi } from "../_shared/public-api/url.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import {
  copyClientMedia,
  fileNameOf,
  LIBRARY_BUCKET,
  removeCopy,
  requireSafeName,
  storedFile,
} from "./media-library-files.ts";

type Db = Pick<DbClient, "storage" | "from" | "rpc">;
type Caller = { tenantId: string; userId: string };

/** A path in the caller's folder and a one-time link to PUT the file there, for each name. */
export async function libraryUploadLinks(
  sb: Db,
  caller: Caller,
  names: Array<string>,
): Promise<Array<{ path: string; upload_url: string }>> {
  const folder = await libraryFolder(sb, caller);
  const paths = names.map(
    (name) => `${folder}${crypto.randomUUID()}/${requireSafeName(name)}`,
  );

  return await Promise.all(
    paths.map(async (path) => ({
      path,
      upload_url: await uploadLink(sb, path, LIBRARY_BUCKET),
    })),
  );
}

/** Lists an uploaded file, or a copy of a client's file, in the library; returns its link. */
export async function addToLibrary(
  sb: Db,
  caller: Caller,
  given: { path: string; mediaId: string; name: string },
) {
  if (!given.path === !given.mediaId) {
    throw new Error("give either path or media_id");
  }
  const folder = await libraryFolder(sb, caller);
  const { path, copied } = given.mediaId
    ? await copyClientMedia(sb, caller.tenantId, folder, given.mediaId)
    : { path: ownPath(given.path, folder), copied: false };

  try {
    return await listFile(sb, caller, path, given.name || fileNameOf(path));
  } catch (error) {
    if (copied) {
      await removeCopy(sb, path);
    }
    throw error;
  }
}

/** Adds the stored file's row to the library. */
async function listFile(sb: Db, caller: Caller, path: string, name: string) {
  const file = await storedFile(sb, LIBRARY_BUCKET, path);
  const url = onPublicApi(
    sb.storage.from(LIBRARY_BUCKET).getPublicUrl(path).data.publicUrl,
  );

  const { data: id, error } = await sb.rpc("wa_gateway_media_add", {
    p_auth_user_id: caller.userId,
    p_tenant_id: caller.tenantId,
    p_name: name,
    p_file_key: path,
    p_url: url,
    p_mime_type: file.type,
    p_size: file.size,
  });
  if (error) {
    throw new Error(`the file was not added: ${error.message}`);
  }
  return { id, url, mime_type: file.type, size: file.size };
}

/** The caller's library, newest first. */
export async function listLibrary(
  sb: Db,
  caller: Caller,
  search: string,
  limit: number,
) {
  const { data, error } = await sb.rpc("wa_gateway_media_list", {
    p_auth_user_id: caller.userId,
    p_tenant_id: caller.tenantId,
    p_search: search,
    p_limit: Math.trunc(limit),
  });
  if (error) {
    throw new Error(`media library not read: ${error.message}`);
  }
  return data;
}

/** The caller's folder in the bucket. */
async function libraryFolder(sb: Db, caller: Caller): Promise<string> {
  const { data, error } = await sb.rpc("wa_gateway_media_owner", {
    p_auth_user_id: caller.userId,
  });
  if (error) {
    throw new Error(`media library not read: ${error.message}`);
  }
  if (!data) {
    throw new Error("this user has never signed in to the WhatsApp gateway");
  }
  return `media/${data}/`;
}

/** The given path when it is a file of the caller's folder. */
function ownPath(path: string, folder: string): string {
  const [id, name, ...rest] = path.slice(folder.length).split("/");
  const own =
    path.startsWith(folder) &&
    !!asUuidOrNull(id) &&
    rest.length === 0 &&
    safeFileName(name ?? "") === name;
  if (!own) {
    throw new Error(
      "path must be one that get_media_library_upload_links gave",
    );
  }
  return path;
}
