/**
 * The files of a send that waits for approval are copied to our storage before it is queued, so
 * what the approver opens is what goes out: the link the caller gave could serve another file later.
 */
import { projectFileStore } from "../../_shared/project-routes/files.ts";
import { keepEveryFile } from "../../_shared/project-routes/files-to-send.ts";
import { readLink } from "../../_shared/agent-uploads/store.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { sendMessageFiles } from "../executors/send-message-files.ts";

/** The tool whose `files` are links the caller gives. */
const SEND_WITH_LINKS = "send_whatsapp_via_gateway";
/** The tool whose `files` are uploads already in our storage, which can't be replaced there. */
const SEND_WITH_UPLOADS = "send_message";

/** The call's arguments with each file replaced by a link to our own copy, or why it can't be queued. */
export async function pinFiles(
  supabase: DbClient,
  tenantId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<{ args: Record<string, unknown> } | { error: string }> {
  if (args.files == null) {
    return { args };
  }
  if (name === SEND_WITH_UPLOADS) {
    const uploads = await sendMessageFiles(supabase, tenantId, args);
    if ("error" in uploads) {
      return uploads;
    }
    // Links the approver can open; the send reads the path in each (uploadPathOf).
    const files = await Promise.all(
      uploads.paths.map((path) => readLink(supabase, path)),
    );
    return { args: { ...args, files } };
  }
  if (name !== SEND_WITH_LINKS) {
    return { args };
  }
  const kept = await keepEveryFile(
    () => projectFileStore(supabase),
    tenantId,
    args.files,
  );
  if ("error" in kept) {
    return kept;
  }
  const files = kept.files.map(
    ({ attachment }) =>
      `${attachment.url}#${encodeURIComponent(attachment.name)}`,
  );
  return { args: { ...args, files } };
}
