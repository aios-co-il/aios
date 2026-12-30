/**
 * A send that public.claude_send_as queued for an approved send_message row
 * (requested_by "approval:<id>", set by run-ai-agent's send_message after
 * David approved it in the queue) goes out as approved_send with the row as
 * proof, so the client-send guard lets it reach a client's group. Only when
 * the row approved this text and these files for this group; any other send
 * stays "chat".
 */

import { uploadPathOf } from "../_shared/agent-uploads/path.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

const APPROVAL_PREFIX = "approval:";

/** The approval that proves this send, or null when none does. */
export async function provingApproval(
  db: Pick<DbClient, "from">,
  send: {
    tenant_id: string;
    content: string;
    files?: Array<string>;
    requested_by?: string | null;
  },
  groupId: string | null,
): Promise<string | null> {
  const requestedBy = send.requested_by ?? "";
  const approvalId = requestedBy.startsWith(APPROVAL_PREFIX)
    ? asUuidOrNull(requestedBy.slice(APPROVAL_PREFIX.length))
    : null;
  if (!approvalId || !groupId) {
    return null;
  }
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("tool_input")
    .eq("id", approvalId)
    .eq("tenant_id", send.tenant_id)
    .eq("action_type", "agent_direct_tool")
    .eq("tool_name", "send_message")
    .in("status", ["executing", "executed"])
    .maybeSingle();
  if (error) {
    throw new Error(`agent_approval_queue: ${error.message}`);
  }
  const input = (data?.tool_input ?? {}) as Record<string, unknown>;
  const sameGroup =
    input.contact_type === "group" &&
    asUuidOrNull(input.contact_id) === groupId;
  const sameText =
    typeof input.message_text === "string" &&
    input.message_text.trim() === send.content.trim();
  const sameFiles =
    fileKeys(input.files, send.tenant_id) ===
    fileKeys(send.files, send.tenant_id);
  return sameGroup && sameText && sameFiles ? approvalId : null;
}

/** The files as one comparable text: an upload by its path, any other by its link. */
function fileKeys(files: unknown, tenantId: string): string {
  const list = Array.isArray(files) ? files : [];
  return JSON.stringify(
    list.map((file) => uploadPathOf(file, tenantId) ?? String(file)),
  );
}
