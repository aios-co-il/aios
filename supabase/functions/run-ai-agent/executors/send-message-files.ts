import { uploadsToSend } from "../../_shared/agent-uploads/store.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The uploads a send_message carries, or why it can't go: only a group or a free phone gets files. */
export async function sendMessageFiles(
  supabase: DbClient,
  tenantId: string,
  args: { contact_type?: unknown; files?: unknown },
): Promise<{ paths: Array<string> } | { error: string }> {
  const hasFiles = Array.isArray(args.files)
    ? args.files.length > 0
    : args.files != null;
  if (!hasFiles) {
    return { paths: [] };
  }
  if (args.contact_type !== "group" && args.contact_type !== "phone") {
    return {
      error:
        'Nothing was sent. Files go only to contact_type "group" or "phone".',
    };
  }
  return await uploadsToSend(supabase, tenantId, args.files);
}
