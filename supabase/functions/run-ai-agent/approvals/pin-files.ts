/**
 * The files of a send that waits for approval are copied to our storage before it is queued, so
 * what the approver opens is what goes out: the link the caller gave could serve another file later.
 */
import { projectFileStore } from "../../_shared/project-routes/files.ts";
import { keepEveryFile } from "../../_shared/project-routes/files-to-send.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The one tool whose `files` go out with a send. */
const SEND_WITH_FILES = "send_whatsapp_via_gateway";

/** The call's arguments with each file replaced by a link to our own copy, or why it can't be queued. */
export async function pinFiles(
  supabase: DbClient,
  tenantId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<{ args: Record<string, unknown> } | { error: string }> {
  if (name !== SEND_WITH_FILES || args.files == null) {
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
