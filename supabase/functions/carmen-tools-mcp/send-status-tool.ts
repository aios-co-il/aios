/** get_send_status: whether a send_message that answered "queued" went out, with all its files. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

const NAME = "get_send_status";

/** claude-send-as is stopped after 150 seconds; a row still open well after that has no sender. */
const STALE_MS = 5 * 60 * 1000;

export const SEND_STATUS_TOOLS = [
  {
    name: NAME,
    description:
      "What happened to a send_message to a group or a phone, by the log_id it returned. sent: the text and every file went out. queued or sending: ask again in a minute. failed: see error, which says how many files went out before it. unknown: the line did not confirm; never send again, tell the user.",
    inputSchema: {
      type: "object",
      required: ["log_id"],
      properties: { log_id: { type: "string" } },
    },
  },
];

export function isSendStatusTool(name: string): boolean {
  return name === NAME;
}

/** The outcome of one send of the tenant; throws when the tenant has no such send. */
export async function sendStatus(
  db: Pick<DbClient, "from">,
  tenantId: string,
  args: Record<string, unknown>,
) {
  const logId = asUuidOrNull(args.log_id);
  if (!logId) {
    throw new Error("log_id is not valid");
  }
  const { data, error } = await db
    .from("claude_send_as_log")
    .select("status, error, files, created_at, updated_at")
    .eq("id", logId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`send status not read: ${error.message}`);
  }
  if (!data) {
    throw new Error("no such send");
  }
  const { files, ...outcome } = data;
  const open = outcome.status === "queued" || outcome.status === "sending";
  if (open && Date.now() - Date.parse(outcome.updated_at) > STALE_MS) {
    return {
      ...outcome,
      status: "unknown",
      error:
        "the send stopped before it finished; some of it may have gone out",
      files: files.length,
    };
  }
  return { ...outcome, files: files.length };
}
