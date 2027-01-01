/** Upload links, checks and temporary read links for the files in path.ts. */
import { onPublicApi } from "../public-api/url.ts";
import type { DbClient } from "../supabase-clients.ts";
import { AGENT_UPLOADS_BUCKET, uploadPathOf } from "./path.ts";

type Storage = Pick<DbClient, "storage">;

/**
 * The most files one send carries. With 5 to 20 seconds between two messages, a text and six
 * files end within 150 seconds, the shortest limit of an edge function, when the line is free.
 */
export const MAX_SEND_FILES = 6;
/**
 * A send still open this long after its last change has stopped: an edge function is ended after
 * 400 seconds at most.
 */
export const OPEN_SEND_MS = 7 * 60 * 1000;
/** The most one upload holds: WhatsApp's own limit for a video. */
export const MAX_FILE_BYTES = 16 * 1024 * 1024;
/** How long a read link works: an approver opens it, and the line may fetch it late. */
const READ_LINK_SECONDS = 24 * 60 * 60;

/**
 * A one-time link to PUT the file at `path` of the bucket. It keeps the project's own address: the agents'
 * cloud network allows that host.
 */
export async function uploadLink(
  sb: Storage,
  path: string,
  bucket = AGENT_UPLOADS_BUCKET,
): Promise<string> {
  const { data, error } = await sb.storage
    .from(bucket)
    .createSignedUploadUrl(path);
  if (error || !data?.signedUrl) {
    throw new Error(`upload link failed: ${error?.message ?? "no url"}`);
  }
  return data.signedUrl;
}

/** A temporary read link to an upload. */
export async function readLink(sb: Storage, path: string): Promise<string> {
  const { data, error } = await sb.storage
    .from(AGENT_UPLOADS_BUCKET)
    .createSignedUrl(path, READ_LINK_SECONDS);
  if (error || !data?.signedUrl) {
    throw new Error(`file link failed: ${error?.message ?? "no url"}`);
  }
  return onPublicApi(data.signedUrl);
}

/** The org's uploads that `given` names, in order, or why they can't be sent. */
export async function uploadsToSend(
  sb: Storage,
  tenantId: string,
  given: unknown,
): Promise<{ paths: Array<string> } | { error: string }> {
  if (given == null) {
    return { paths: [] };
  }
  if (!Array.isArray(given) || given.length > MAX_SEND_FILES) {
    return {
      error: `Nothing was sent. files must be a list of up to ${MAX_SEND_FILES}.`,
    };
  }
  const paths = given.map((file) => uploadPathOf(file, tenantId));
  const named = paths.filter((path) => path !== null);
  if (named.length !== given.length) {
    return {
      error:
        "Nothing was sent. Each file must be a path that get_file_upload_links returned.",
    };
  }
  const problems = await Promise.all(named.map((path) => problemOf(sb, path)));
  const found = problems.filter((problem) => problem !== null);
  return found.length
    ? { error: `Nothing was sent. ${found.join("; ")}` }
    : { paths: named };
}

/** Why the stored file can't be sent, or null. */
async function problemOf(sb: Storage, path: string): Promise<string | null> {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data, error } = await sb.storage
    .from(AGENT_UPLOADS_BUCKET)
    .info(path);
  if (error || !data) {
    console.warn(`[agent-uploads] ${path} not read: ${error?.message}`);
    return `${name} was not uploaded`;
  }
  if (!data.size) {
    return `${name} is empty`;
  }
  return data.size > MAX_FILE_BYTES ? `${name} is over 16 MB` : null;
}
