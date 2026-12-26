/** The files a WhatsApp send carries after its text: all copied to our storage first, or no send. */
import type { ProjectFileStore } from "./files.ts";
import {
  type Fetcher,
  fileLinksOf,
  keepReplyFiles,
  MAX_REPLY_FILES,
  type ReplyFile,
} from "./reply-files.ts";

/** A file kept in the org's storage. */
export type KeptFile = Extract<ReplyFile, { kept: true }>;

/** Every file kept, for a send that must carry them all, or why it can't go. */
export async function keepEveryFile(
  store: () => ProjectFileStore,
  tenantId: string,
  given: unknown,
  fetcher: Fetcher = fetch,
): Promise<{ files: Array<KeptFile> } | { error: string }> {
  const links = fileLinksOf(given);
  if (!links) {
    return { error: `files must be up to ${MAX_REPLY_FILES} https links` };
  }
  if (links.length === 0) {
    return { files: [] };
  }
  const kept = await keepReplyFiles(store(), tenantId, links, fetcher);
  const files = kept.filter((file): file is KeptFile => file.kept);
  const refused = kept.flatMap((file) => (file.kept ? [] : [file.name]));
  return refused.length
    ? {
        error:
          `Nothing was sent. These files can't be sent: ${refused.join(", ")}. A file must open at ` +
          "a public https link, be a picture, video, audio or PDF, and be up to 16 MB.",
      }
    : { files };
}

/** What a send answers about its files, so a text that went out is not sent again. */
export function filesReport(
  count: number,
  unsent: ReadonlyArray<string>,
): Record<string, unknown> {
  return unsent.length
    ? {
        files_sent: count - unsent.length,
        files_not_confirmed: unsent,
        note: "The text was sent. Do not send it again; tell the user which files may not have arrived.",
      }
    : { files_sent: count };
}
