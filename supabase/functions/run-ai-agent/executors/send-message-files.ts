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

/** After this a send that is still open has stopped (claude-send-as has 150 seconds). */
const OPEN_SEND_MS = 5 * 60 * 1000;

/**
 * Why a send with files has to wait, or null. Two at once ask the line for more waiting than one
 * function run has, and the messages past that would go out with no gap between them.
 */
export async function otherFilesGoingOut(
  supabase: DbClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("claude_send_as_log")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("status", ["queued", "sending"])
    .not("files", "eq", "{}")
    .gte("updated_at", new Date(Date.now() - OPEN_SEND_MS).toISOString())
    .limit(1);
  if (error) {
    throw new Error(`open sends not read: ${error.message}`);
  }
  return data.length
    ? "Nothing was sent. Another send with files is still going out from this line. Try again in two minutes, with the same paths."
    : null;
}
