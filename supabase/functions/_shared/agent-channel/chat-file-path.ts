/** Finds a file in a person's own chat folder: the one a path or a link names, or the last PDF. */
import type { DbClient } from "../supabase-clients.ts";
import { COMMAND_CENTER_FILES_BUCKET } from "./attachment-bucket.ts";

/** The bucket's address in front of a path, as the chat signs it. */
const ADDRESS = new RegExp(
  `^https?://[^/]+/storage/v1/object/(sign/)?${COMMAND_CENTER_FILES_BUCKET}/`,
);

/** What the chat's upload writes after the folder: `<time>-<name>`. */
const FILE_NAME = /^\d+-[\w.-]{1,300}$/;

/**
 * The path in `userId`'s own folder that `value` names, or null. Only the path is taken from a
 * link: its host and its signature are never used, so the file is always read from our bucket.
 */
export function ownChatFilePath(value: unknown, userId: string): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const path = value
    .trim()
    .replace(ADDRESS, "")
    .replace(/[?#].*$/, "");
  const [folder, name, ...rest] = path.split("/");
  const own = folder === userId && rest.length === 0;
  return own && FILE_NAME.test(name ?? "") ? path : null;
}

/** How long after attaching a PDF "the last one" still means it. */
const LAST_PDF_MS = 60 * 60 * 1000;

/** Newest files looked at; a storage search matches only the start of a name, not its ending. */
const FILES_LISTED = 50;

/** The path of the last PDF this person attached in the past hour, or null. */
export async function lastChatPdf(
  db: DbClient,
  userId: string,
): Promise<string | null> {
  // Names start with the upload's time, so the last name is the last file.
  const { data, error } = await db.storage
    .from(COMMAND_CENTER_FILES_BUCKET)
    .list(userId, {
      limit: FILES_LISTED,
      sortBy: { column: "name", order: "desc" },
    });
  if (error) {
    throw new Error(`the chat's files were not listed: ${error.message}`);
  }
  const name = data.find((file) => /\.pdf$/i.test(file.name))?.name ?? "";
  const recent = Date.now() - Number.parseInt(name, 10) < LAST_PDF_MS;
  return recent ? ownChatFilePath(`${userId}/${name}`, userId) : null;
}
