import { loadOwnClaudeApprovalRequired } from "../../_shared/carmen/approvals/load-outbound-setting.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { CLAUDE_BYO_CALLER } from "./member-caller.ts";

/**
 * The sends an owner may let a member's own Claude start without approval: from
 * the org's own lines, or to its staff. send_message is not one: it leaves from
 * a person's own line.
 */
const OWN_CLAUDE_SENDS: ReadonlySet<string> = new Set([
  "send_whatsapp_via_gateway",
  "send_whatsapp_list",
  "send_whatsapp_to_staff",
  "send_message_to_campaigner",
]);

/**
 * Which tools the org lets this caller send with at once: OWN_CLAUDE_SENDS for a
 * member's own Claude when the org's switch is off, else none. When the switch
 * can't be read, the sends wait for approval.
 */
export async function ownClaudeSends(
  db: Pick<DbClient, "from">,
  tenantId: string,
  caller: string,
): Promise<ReadonlySet<string>> {
  if (caller !== CLAUDE_BYO_CALLER) {
    return new Set();
  }
  try {
    const required = await loadOwnClaudeApprovalRequired(db, tenantId);
    return required ? new Set() : OWN_CLAUDE_SENDS;
  } catch (e) {
    console.error("[own-claude] approval switch read failed:", e);
    return new Set();
  }
}
